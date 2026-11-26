import type {} from 'multer';
import { HttpStatus, Injectable } from '@nestjs/common';
import { buatKodeBooking, formatTanggalPanjang, type StatusBooking } from '@firdaus/shared';
import { Prisma, type JenisUnitPenunjang, type PrismaClient } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { GalatBisnis, dilarang, tidakDitemukan } from '../common/galat';
import { formatTanggal, hariIniRs, hariIso, sekarang, tambahHari, tanggal, waktuRs } from '../common/waktu';
import type { PenggunaPetugas } from '../auth/dekorator';
import { BookingService } from '../booking/booking.service';
import { StatusService } from '../booking/status.service';
import { NotifikasiService } from '../notifikasi/notifikasi.service';
import { RealtimeGateway } from '../realtime/realtime.gateway';
import { simpanBerkas, tandaiTautan } from './berkas';
import { AWALAN_UNIT, JAM_SHIFT_HD, uraiNilai } from './penunjang.service';

type Aksi = 'hadir' | 'mulai' | 'selesai' | 'tidak-hadir';
const AWALAN_HASIL: Partial<Record<JenisUnitPenunjang, string>> = { LAB: 'LAB', RADIOLOGI: 'RAD', MCU: 'MCU' };
const JENIS_DGN_HASIL: JenisUnitPenunjang[] = ['LAB', 'RADIOLOGI', 'MCU'];

const umur = (lahir: Date) => {
  const kini = hariIniRs();
  let u = kini.getUTCFullYear() - lahir.getUTCFullYear();
  if (kini.getUTCMonth() < lahir.getUTCMonth() || (kini.getUTCMonth() === lahir.getUTCMonth() && kini.getUTCDate() < lahir.getUTCDate())) u--;
  return u;
};

/**
 * Meja unit penunjang (petugas lab, radiologi, MCU, HD, rehab) dan meja validasi dokter
 * penanggung jawab. Hak akses mengikuti jenis unit petugas: petugas radiologi melihat
 * semua alat radiologi (Rontgen, USG, CT).
 */
@Injectable()
export class UnitPenunjangService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly booking: BookingService,
    private readonly status: StatusService,
    private readonly notifikasi: NotifikasiService,
    private readonly realtime: RealtimeGateway,
  ) {}

  // ───────────────────────── Akses ─────────────────────────

  async jenisPetugas(p: PenggunaPetugas): Promise<JenisUnitPenunjang | null> {
    if (!p.unitId) return null;
    return (await this.prisma.unitPenunjang.findUnique({ where: { id: p.unitId } }))?.jenis ?? null;
  }

  private async pastikanAkses(p: PenggunaPetugas, jenis: JenisUnitPenunjang) {
    if (p.peran === 'SUPERADMIN' || p.peran === 'MANAJEMEN' || p.peran === 'ADMISI') return;
    const milik = await this.jenisPetugas(p);
    if (milik !== jenis) throw dilarang('Unit ini bukan unit kerja Anda.');
  }

  // ───────────────────────── Papan unit ─────────────────────────

  async papan(p: PenggunaPetugas, jenisTeks: string, tanggalTeks?: string) {
    const jenis = jenisTeks.toUpperCase() as JenisUnitPenunjang;
    if (!['LAB', 'RADIOLOGI', 'HD', 'MCU', 'REHAB'].includes(jenis)) throw tidakDitemukan('Jenis unit');
    await this.pastikanAkses(p, jenis);
    const hari = tanggalTeks ? tanggal(tanggalTeks) : hariIniRs();
    const unit = await this.prisma.unitPenunjang.findMany({
      where: { jenis, aktif: true },
      orderBy: { urutan: 'asc' },
      include: {
        slot: {
          where: { tanggal: hari },
          orderBy: { jamMulai: 'asc' },
          include: {
            booking: {
              where: { status: { notIn: ['DIBATALKAN', 'KEDALUWARSA'] } },
              orderBy: { urutan: 'asc' },
              include: {
                pasien: true,
                penjamin: true,
                item: { include: { layanan: true } },
                paketMcu: true,
                hasil: { orderBy: { diunggahPada: 'desc' }, take: 1 },
                paketTerapi: true,
                permintaanTukar: { where: { status: 'MENUNGGU' }, include: { slotTujuan: true } },
              },
            },
          },
        },
      },
    });

    const stub = (b: (typeof unit)[number]['slot'][number]['booking'][number]) => ({
      kodeBooking: b.kodeBooking,
      nomorAntrean: b.nomorAntrean,
      status: b.status,
      nama: b.pasien.nama,
      umur: umur(b.pasien.tglLahir),
      penjamin: b.penjamin.jenis === 'UMUM' ? 'Umum' : b.penjamin.jenis === 'BPJS' ? 'BPJS' : b.penjamin.nama,
      layanan: b.paketMcu?.nama ?? b.item.map((i) => i.layanan.nama).join(', '),
      sesiKe: b.sesiKe,
      jumlahSesi: b.paketTerapi?.jumlahSesi ?? null,
      checkInPada: b.checkInPada,
      selesaiPada: b.selesaiPada,
      dikonfirmasiPada: b.dikonfirmasiPada,
      menungguBayar: b.status === 'MENUNGGU_BAYAR',
      hasil: b.hasil[0] ? { id: b.hasil[0].id, nomor: b.hasil[0].nomor, status: b.hasil[0].status } : null,
      tukar: b.permintaanTukar[0] ? { id: b.permintaanTukar[0].id, ke: `${formatTanggal(b.permintaanTukar[0].slotTujuan.tanggal)} ${b.permintaanTukar[0].slotTujuan.jamMulai}` } : null,
    });

    const semua = unit.flatMap((u) => u.slot.flatMap((s) => s.booking));
    const menungguUnggah = JENIS_DGN_HASIL.includes(jenis)
      ? await this.prisma.booking.findMany({
          where: {
            status: 'SELESAI',
            tanggal: { gte: tambahHari(hari, -7), lte: hari },
            slotPenunjang: { unit: { jenis } },
            OR: [{ hasil: { none: {} } }, { hasil: { some: { status: 'DIKEMBALIKAN' } } }],
          },
          include: { pasien: true, item: { include: { layanan: true } }, paketMcu: true, slotPenunjang: { include: { unit: true } }, hasil: { take: 1, orderBy: { diunggahPada: 'desc' } } },
          orderBy: { selesaiPada: 'asc' },
        })
      : [];
    const permintaanTukar =
      jenis === 'HD'
        ? await this.prisma.permintaanTukar.findMany({
            where: { status: 'MENUNGGU' },
            include: { booking: { include: { pasien: true, slotPenunjang: true } }, slotTujuan: true },
            orderBy: { dibuatPada: 'asc' },
          })
        : [];

    return {
      jenis,
      tanggal: formatTanggal(hari),
      tanggalTeks: formatTanggalPanjang(formatTanggal(hari)),
      ringkasan: {
        terjadwal: semua.length,
        hadir: semua.filter((b) => ['CHECK_IN', 'DIPANGGIL', 'DILAYANI'].includes(b.status)).length,
        selesai: semua.filter((b) => b.status === 'SELESAI').length,
        menungguUnggah: menungguUnggah.length,
      },
      unit: unit.map((u) => ({
        kode: u.kode,
        nama: u.nama,
        modalitas: u.modalitas,
        lokasi: u.lokasi,
        tanpaSlotJam: u.tanpaSlotJam,
        durasiSlotMenit: u.durasiSlotMenit,
        slot: u.slot.map((s) => ({ id: s.id, jamMulai: s.jamMulai, jamSelesai: s.jamSelesai, kapasitas: s.kapasitas, terpakai: s.terpakai, status: s.status, booking: s.booking.map(stub) })),
      })),
      menungguUnggah: menungguUnggah.map((b) => ({
        kodeBooking: b.kodeBooking,
        nomorAntrean: b.nomorAntrean,
        nama: b.pasien.nama,
        layanan: b.paketMcu?.nama ?? b.item.map((i) => i.layanan.nama).join(', '),
        unit: b.slotPenunjang!.unit.nama,
        selesaiPada: b.selesaiPada,
        dikembalikan: b.hasil[0]?.status === 'DIKEMBALIKAN' ? b.hasil[0].alasanKembali : null,
      })),
      permintaanTukar: permintaanTukar.map((t) => ({
        id: t.id,
        kodeBooking: t.booking.kodeBooking,
        nama: t.booking.pasien.nama,
        dari: { tanggal: formatTanggal(t.booking.tanggal), jam: t.booking.slotPenunjang!.jamMulai },
        ke: { tanggal: formatTanggal(t.slotTujuan.tanggal), jam: t.slotTujuan.jamMulai, sisa: t.slotTujuan.kapasitas - t.slotTujuan.terpakai },
        alasan: t.alasan,
      })),
    };
  }

  // ───────────────────────── Status pemeriksaan ─────────────────────────

  async aksi(p: PenggunaPetugas, kode: string, aksi: Aksi) {
    const b = await this.prisma.booking.findUnique({ where: { kodeBooking: kode.toUpperCase() }, include: { slotPenunjang: { include: { unit: true } } } });
    if (!b?.slotPenunjang) throw tidakDitemukan('Booking penunjang');
    const unit = b.slotPenunjang.unit;
    await this.pastikanAkses(p, unit.jenis);
    const urutan: Record<Aksi, StatusBooking[]> = {
      hadir: ['CHECK_IN'],
      mulai: ['DIPANGGIL', 'DILAYANI'],
      selesai: ['SELESAI'],
      'tidak-hadir': ['TIDAK_HADIR'],
    };
    await this.prisma.$transaction(async (tx) => {
      let kini = b;
      for (const ke of urutan[aksi]) {
        await this.status.ubahDalamTx(tx, kini, ke, { petugasId: p.sub, catatan: `Unit ${unit.nama}` });
        kini = { ...kini, status: ke };
      }
      if (aksi === 'selesai' && b.paketTerapiId) {
        const selesai = await tx.booking.count({ where: { paketTerapiId: b.paketTerapiId, status: 'SELESAI' } });
        await tx.paketTerapi.update({ where: { id: b.paketTerapiId }, data: { sesiTerpakai: selesai } });
      }
    });
    this.siarkan(unit.jenis, b.kodeBooking);
    return this.papan(p, unit.jenis, formatTanggal(b.tanggal));
  }

  // ───────────────────────── Unggah hasil ─────────────────────────

  async validatorUntuk(jenisTeks: string) {
    const jenis = jenisTeks.toUpperCase() as JenisUnitPenunjang;
    const dokter = await this.prisma.petugas.findMany({ where: { peran: 'DOKTER_PENUNJANG', aktif: true, unitPenunjang: { jenis } }, orderBy: { nama: 'asc' } });
    return dokter.map((d) => ({ id: d.id, nama: d.nama }));
  }

  async unggahHasil(p: PenggunaPetugas, kode: string, berkas: Express.Multer.File | undefined, d: { judul?: string; kesan?: string; nilai?: string; validatorId: string }) {
    const b = await this.prisma.booking.findUnique({
      where: { kodeBooking: kode.toUpperCase() },
      include: { slotPenunjang: { include: { unit: true } }, item: { include: { layanan: true } }, paketMcu: true, hasil: { orderBy: { diunggahPada: 'desc' }, take: 1 } },
    });
    if (!b?.slotPenunjang) throw tidakDitemukan('Booking penunjang');
    const unit = b.slotPenunjang.unit;
    await this.pastikanAkses(p, unit.jenis);
    if (!JENIS_DGN_HASIL.includes(unit.jenis)) throw new GalatBisnis('TANPA_HASIL', `${unit.nama} tidak mengunggah hasil pemeriksaan.`);
    if (b.status !== 'SELESAI') throw new GalatBisnis('BELUM_SELESAI', 'Tandai pemeriksaan selesai sebelum mengunggah hasil.');
    const lama = b.hasil[0];
    if (lama && lama.status !== 'DIKEMBALIKAN') throw new GalatBisnis('SUDAH_DIUNGGAH', `Hasil ${lama.nomor} sudah diunggah.`, HttpStatus.CONFLICT);
    if (!berkas) throw new GalatBisnis('BERKAS_WAJIB', 'Lampirkan PDF hasil.');
    if (berkas.mimetype !== 'application/pdf') throw new GalatBisnis('BERKAS_TIDAK_DIDUKUNG', 'Hasil harus berupa PDF.');
    if (berkas.size > 15 * 1024 * 1024) throw new GalatBisnis('BERKAS_TERLALU_BESAR', 'Ukuran PDF maksimal 15 MB.');
    const validator = await this.prisma.petugas.findUnique({ where: { id: d.validatorId }, include: { unitPenunjang: true } });
    if (!validator || validator.peran !== 'DOKTER_PENUNJANG' || validator.unitPenunjang?.jenis !== unit.jenis) {
      throw new GalatBisnis('VALIDATOR_TIDAK_VALID', 'Pilih dokter penanggung jawab unit ini.');
    }
    const nilai = uraiNilai(d.nilai);
    if (unit.jenis !== 'RADIOLOGI' && !nilai.length && !d.kesan) throw new GalatBisnis('ISI_HASIL', 'Isi nilai pemeriksaan atau kesan agar tampil di HP pasien.');
    if (unit.jenis === 'RADIOLOGI' && !d.kesan) throw new GalatBisnis('KESAN_WAJIB', 'Isi kesan dokter radiologi agar tampil di HP pasien.');

    const lokasi = await simpanBerkas('hasil', berkas.originalname, berkas.buffer);
    const judul = d.judul ?? b.paketMcu?.nama ?? b.item.map((i) => i.layanan.nama).join(' & ');
    const data = {
      judul,
      kesan: d.kesan ?? null,
      nilai: nilai.length ? (nilai as Prisma.InputJsonValue) : Prisma.JsonNull,
      lokasiFile: lokasi,
      namaFile: berkas.originalname.slice(0, 120),
      status: 'DRAF' as const,
      diunggahOleh: p.sub,
      validatorId: validator.id,
      diunggahPada: sekarang(),
      alasanKembali: null,
    };
    const h = lama
      ? await this.prisma.hasilPenunjang.update({ where: { id: lama.id }, data })
      : await this.buatDenganNomor(this.prisma, b.id, AWALAN_HASIL[unit.jenis]!, data);
    this.siarkan(unit.jenis, b.kodeBooking);
    return { id: h.id, nomor: h.nomor, status: h.status };
  }

  /** Nomor hasil berurutan per awalan (LAB-0412); ulangi bila bentrok. */
  async buatDenganNomor(
    db: Pick<PrismaClient, 'hasilPenunjang'>,
    bookingId: string,
    awalan: string,
    data: Omit<Prisma.HasilPenunjangUncheckedCreateInput, 'bookingId' | 'nomor'>,
  ) {
    for (let i = 0; ; i++) {
      const n = (await db.hasilPenunjang.count({ where: { nomor: { startsWith: `${awalan}-` } } })) + 401 + i;
      try {
        return await db.hasilPenunjang.create({ data: { ...data, bookingId, nomor: `${awalan}-${String(n).padStart(4, '0')}` } });
      } catch (e) {
        if (!(e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') || i > 5) throw e;
      }
    }
  }

  // ───────────────────────── Validasi dokter ─────────────────────────

  async antreanValidasi(p: PenggunaPetugas, jenisTeks?: string) {
    const jenisSaya = await this.jenisPetugas(p);
    const jenis = (jenisTeks?.toUpperCase() as JenisUnitPenunjang | undefined) ?? jenisSaya ?? undefined;
    if (jenis && p.peran !== 'SUPERADMIN' && p.peran !== 'MANAJEMEN' && jenisSaya !== jenis) throw dilarang('Unit ini bukan unit kerja Anda.');
    const hasil = await this.prisma.hasilPenunjang.findMany({
      where: {
        status: 'DRAF',
        ...(p.peran === 'DOKTER_PENUNJANG' ? { validatorId: p.sub } : {}),
        ...(jenis ? { booking: { slotPenunjang: { unit: { jenis } } } } : {}),
      },
      include: {
        booking: {
          include: {
            pasien: true,
            slotPenunjang: { include: { unit: true } },
            orderDipenuhi: { include: { dokter: true } },
            dokumen: { where: { jenis: 'PENGANTAR' } },
          },
        },
      },
      orderBy: { diunggahPada: 'asc' },
    });
    const petugas = await this.prisma.petugas.findMany({ where: { id: { in: hasil.map((h) => h.diunggahOleh).filter(Boolean) as string[] } } });
    return {
      jumlah: hasil.length,
      hasil: hasil.map((h) => {
        const nilai = (Array.isArray(h.nilai) ? h.nilai : []) as { tanda?: string | null }[];
        const b = h.booking;
        return {
          id: h.id,
          nomor: h.nomor,
          judul: h.judul,
          jenis: b.slotPenunjang!.unit.jenis,
          unit: b.slotPenunjang!.unit.nama,
          kodeBooking: b.kodeBooking,
          pasien: { nama: b.pasien.nama, umur: umur(b.pasien.tglLahir), jenisKelamin: b.pasien.jenisKelamin },
          pengantar: b.orderDipenuhi[0]?.dokter.nama ?? b.dokumen[0]?.catatan?.replace(/^Dokter pengirim:\s*/, '') ?? null,
          diperiksaPada: b.selesaiPada,
          diunggahPada: h.diunggahPada,
          diunggahOleh: petugas.find((x) => x.id === h.diunggahOleh)?.nama ?? null,
          nilai: h.nilai,
          luarNormal: nilai.filter((n) => n.tanda).length,
          kesan: h.kesan,
          namaFile: h.namaFile,
        };
      }),
    };
  }

  async validasi(p: PenggunaPetugas, id: string, catatanDokter?: string) {
    const h = await this.ambilHasilUntukDokter(p, id);
    const kini = sekarang();
    await this.prisma.hasilPenunjang.update({
      where: { id: h.id },
      data: { status: 'TERVALIDASI', divalidasiOleh: p.sub, divalidasiPada: kini, terbitPada: kini, catatanDokter: catatanDokter ?? null },
    });
    await this.notifikasi.kirim({
      kode: 'HASIL_TERBIT',
      akunId: h.booking.akunId,
      bookingId: h.booking.id,
      variabel: { nama: h.booking.pasien.nama, pemeriksaan: h.judul },
    });
    this.siarkan(h.booking.slotPenunjang!.unit.jenis, h.booking.kodeBooking);
    return { id: h.id, nomor: h.nomor, status: 'TERVALIDASI', terbitPada: kini };
  }

  async kembalikan(p: PenggunaPetugas, id: string, alasan: string) {
    const h = await this.ambilHasilUntukDokter(p, id);
    await this.prisma.hasilPenunjang.update({ where: { id: h.id }, data: { status: 'DIKEMBALIKAN', alasanKembali: alasan } });
    this.siarkan(h.booking.slotPenunjang!.unit.jenis, h.booking.kodeBooking);
    return { id: h.id, nomor: h.nomor, status: 'DIKEMBALIKAN' };
  }

  async tautanHasil(p: PenggunaPetugas, id: string) {
    const h = await this.prisma.hasilPenunjang.findUnique({ where: { id }, include: { booking: { include: { slotPenunjang: { include: { unit: true } } } } } });
    if (!h) throw tidakDitemukan('Hasil');
    await this.pastikanAkses(p, h.booking.slotPenunjang!.unit.jenis);
    return { url: `/berkas/hasil/${id}?t=${tandaiTautan(id)}` };
  }

  private async ambilHasilUntukDokter(p: PenggunaPetugas, id: string) {
    if (p.peran !== 'DOKTER_PENUNJANG' && p.peran !== 'SUPERADMIN') throw dilarang('Hanya dokter penanggung jawab yang bisa memvalidasi hasil.');
    const h = await this.prisma.hasilPenunjang.findUnique({ where: { id }, include: { booking: { include: { pasien: true, slotPenunjang: { include: { unit: true } } } } } });
    if (!h) throw tidakDitemukan('Hasil');
    if (p.peran === 'DOKTER_PENUNJANG' && h.validatorId !== p.sub) throw dilarang('Hasil ini ditujukan ke dokter lain.');
    if (h.status !== 'DRAF') throw new GalatBisnis('BUKAN_DRAF', `Hasil ${h.nomor} sudah ${h.status === 'TERVALIDASI' ? 'divalidasi' : 'dikembalikan'}.`, HttpStatus.CONFLICT);
    return h;
  }

  // ───────────────────────── Tukar jadwal HD ─────────────────────────

  async putuskanTukar(p: PenggunaPetugas, id: string, setuju: boolean) {
    await this.pastikanAkses(p, 'HD');
    const t = await this.prisma.permintaanTukar.findUnique({ where: { id }, include: { booking: { include: { pasien: true } }, slotTujuan: true } });
    if (!t || t.status !== 'MENUNGGU') throw new GalatBisnis('SUDAH_DIPUTUS', 'Permintaan ini sudah diputuskan.', HttpStatus.CONFLICT);
    await this.prisma.$transaction(async (tx) => {
      if (setuju) {
        const ids = [t.booking.slotPenunjangId!, t.slotTujuanId].sort();
        for (const s of ids) await tx.$queryRaw`SELECT id FROM slot_penunjang WHERE id = ${s}::uuid FOR UPDATE`;
        const tujuan = await tx.slotPenunjang.findUniqueOrThrow({ where: { id: t.slotTujuanId } });
        if (tujuan.status !== 'BUKA' || tujuan.terpakai >= tujuan.kapasitas) throw new GalatBisnis('SLOT_PENUH', 'Shift tujuan sudah penuh.', HttpStatus.CONFLICT);
        await this.booking.lepasSlotDalamTx(tx, t.booking.slotPenunjangId!);
        const terpakai = tujuan.terpakai + 1;
        await tx.slotPenunjang.update({ where: { id: tujuan.id }, data: { terpakai, ...(terpakai >= tujuan.kapasitas ? { status: 'PENUH' as const } : {}) } });
        await tx.booking.update({
          where: { id: t.bookingId },
          data: { slotPenunjangId: tujuan.id, tanggal: tujuan.tanggal, estimasiDilayani: waktuRs(tujuan.tanggal, tujuan.jamMulai), dikonfirmasiPada: null, jumlahUbah: { increment: 1 } },
        });
      }
      await tx.permintaanTukar.update({ where: { id }, data: { status: setuju ? 'DISETUJUI' : 'DITOLAK', diputusOleh: p.sub, diputusPada: sekarang() } });
    });
    if (setuju) {
      await this.notifikasi.kirim({
        kode: 'JADWAL_DIUBAH',
        akunId: t.booking.akunId,
        bookingId: t.bookingId,
        variabel: {
          nama: t.booking.pasien.nama,
          layanan: 'hemodialisa',
          tanggal: formatTanggalPanjang(formatTanggal(t.slotTujuan.tanggal)),
          jam: t.slotTujuan.jamMulai.replace(':', '.'),
          kode_booking: t.booking.kodeBooking,
        },
      });
    }
    this.siarkan('HD', t.booking.kodeBooking);
    return this.papan(p, 'HD');
  }

  private siarkan(jenis: JenisUnitPenunjang, kodeBooking: string) {
    this.realtime.siarkan([`unit:${jenis}`, 'admin', `booking:${kodeBooking}`], 'penunjang', { kodeBooking, jenis });
  }
}

/**
 * Buat booking HD rutin untuk N hari ke depan dari jadwal rutin pasien (dipakai seed & tugas harian).
 * Booking yang sudah ada tidak digandakan.
 */
export async function generateBookingHd(prisma: PrismaClient, opsi: { mulai?: Date; jumlahHari?: number } = {}) {
  const mulai = opsi.mulai ?? hariIniRs();
  const jumlahHari = opsi.jumlahHari ?? 14;
  const [jadwal, unit, umum, bpjs] = await Promise.all([
    prisma.jadwalHd.findMany({ where: { aktif: true }, include: { pasien: { include: { akun: { orderBy: { dibuatPada: 'asc' } } } } } }),
    prisma.unitPenunjang.findUnique({ where: { kode: 'HD' } }),
    prisma.penjamin.findUnique({ where: { kode: 'UMUM' } }),
    prisma.penjamin.findUnique({ where: { kode: 'BPJS' } }),
  ]);
  if (!unit || !umum) return 0;
  const layanan = await prisma.layananPenunjang.findFirst({ where: { unitId: unit.id, kode: 'HD-RUTIN' } });
  let dibuat = 0;
  for (let i = 0; i < jumlahHari; i++) {
    const hari = tambahHari(mulai, i);
    for (const j of jadwal) {
      if (!j.hari.includes(hariIso(hari))) continue;
      const slot = await prisma.slotPenunjang.findUnique({ where: { unitId_tanggal_jamMulai: { unitId: unit.id, tanggal: hari, jamMulai: JAM_SHIFT_HD[j.shift] } } });
      if (!slot || slot.status === 'TUTUP') continue;
      const ada = await prisma.booking.findFirst({ where: { pasienId: j.pasienId, jenis: 'HD', tanggal: hari, status: { notIn: ['DIBATALKAN'] } } });
      if (ada) continue;
      await prisma.$transaction(async (tx) => {
        await tx.$queryRaw`SELECT id FROM slot_penunjang WHERE id = ${slot.id}::uuid FOR UPDATE`;
        const s = await tx.slotPenunjang.findUniqueOrThrow({ where: { id: slot.id } });
        const urutan = (await tx.booking.count({ where: { slotPenunjang: { unitId: unit.id, tanggal: hari } } })) + 1;
        await tx.slotPenunjang.update({ where: { id: s.id }, data: { terpakai: { increment: 1 }, ...(s.terpakai + 1 >= s.kapasitas ? { status: 'PENUH' as const } : {}) } });
        const b = await tx.booking.create({
          data: {
            kodeBooking: buatKodeBooking(),
            pasienId: j.pasienId,
            akunId: j.pasien.akun[0]?.akunId ?? null,
            jenis: 'HD',
            slotPenunjangId: s.id,
            tanggal: hari,
            penjaminId: j.pasien.noBpjs && bpjs ? bpjs.id : umum.id,
            nomorAntrean: `HD-${String(urutan).padStart(3, '0')}`,
            urutan,
            urutanPanggil: urutan * 10,
            estimasiDilayani: waktuRs(hari, s.jamMulai),
            status: 'TERJADWAL',
            sumber: 'LOKET',
            totalBiaya: layanan?.harga,
            ...(layanan ? { item: { create: [{ layananId: layanan.id, harga: layanan.harga }] } } : {}),
          },
        });
        await tx.riwayatStatus.create({ data: { bookingId: b.id, dari: null, ke: 'TERJADWAL', catatan: `Jadwal rutin HD ${j.hari.join('/')} shift ${j.shift.toLowerCase()}` } });
      });
      dibuat++;
    }
  }
  return dibuat;
}
