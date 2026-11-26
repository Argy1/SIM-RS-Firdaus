import { HttpStatus, Inject, Injectable, Logger } from '@nestjs/common';
import {
  buatKodeBooking,
  formatNomorAntrean,
  formatTanggalPanjang,
  LABEL_CAP_DIPERIKSA,
  LABEL_JENIS_KLINIK,
  LABEL_STATUS_BOOKING,
  NAMA_HARI,
  type BuatBookingPoli,
  type StatusBooking,
} from '@firdaus/shared';
import { Prisma } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { PengaturanService } from '../common/pengaturan.service';
import { GalatBisnis, dilarang, tidakDitemukan } from '../common/galat';
import { formatTanggal, hariIniRs, hariIso, sekarang as jamSekarang, tambahHari, waktuRs } from '../common/waktu';
import { AkunService } from '../akun/akun.service';
import { JadwalService } from '../jadwal/jadwal.service';
import { hitungKetersediaan, type JenisKuota } from '../jadwal/ketersediaan';
import { NotifikasiService } from '../notifikasi/notifikasi.service';
import { ANTREAN_BPJS, PAYMENT, VCLAIM, type AntreanBpjsAdapter, type PaymentAdapter, type VclaimAdapter } from '../integrasi/kontrak';
import { StatusService, type Pelaku, type PerubahanStatus } from './status.service';
import { RealtimeGateway } from '../realtime/realtime.gateway';
import { hitungDiDepan } from '../antrean/posisi';

type Tx = Prisma.TransactionClient;
type Sumber = 'APP' | 'WEB' | 'LOKET' | 'KIOSK' | 'MOBILE_JKN';

export const STATUS_AKTIF: StatusBooking[] = ['MENUNGGU_BAYAR', 'TERJADWAL', 'CHECK_IN', 'DIPANGGIL', 'DILAYANI'];

const INCLUDE_DETAIL = {
  pasien: true,
  penjamin: true,
  sesiPraktik: { include: { jadwal: { include: { poli: true, dokter: true } }, dokterPengganti: true } },
  riwayat: { orderBy: { waktu: 'asc' } },
  slotPenunjang: { include: { unit: true } },
  item: { include: { layanan: true } },
  paketMcu: true,
  pembayaran: true,
  hasil: { orderBy: { diunggahPada: 'desc' } },
  paketTerapi: { include: { layanan: true } },
} satisfies Prisma.BookingInclude;

/** Jenis booking yang menghasilkan hasil pemeriksaan (punya jejak lima cap). */
export const JENIS_BERHASIL = ['LAB', 'RADIOLOGI', 'MCU'] as const;

export type BookingDetail = Prisma.BookingGetPayload<{ include: typeof INCLUDE_DETAIL }>;

const jamWib = (d: Date) =>
  new Intl.DateTimeFormat('id-ID', { timeZone: 'Asia/Jakarta', hour: '2-digit', minute: '2-digit', hour12: false })
    .format(d)
    .replace('.', ':');

@Injectable()
export class BookingService {
  private readonly log = new Logger('Booking');

  constructor(
    private readonly prisma: PrismaService,
    private readonly pengaturan: PengaturanService,
    private readonly akun: AkunService,
    private readonly jadwal: JadwalService,
    private readonly status: StatusService,
    private readonly notifikasi: NotifikasiService,
    @Inject(VCLAIM) private readonly vclaim: VclaimAdapter,
    @Inject(ANTREAN_BPJS) private readonly antreanBpjs: AntreanBpjsAdapter,
    @Inject(PAYMENT) private readonly payment: PaymentAdapter,
    private readonly realtime: RealtimeGateway,
  ) {}

  /** Beri tahu papan perawat & dashboard bahwa antrean poli berubah. */
  private siarkan(b: BookingDetail) {
    const poli = b.sesiPraktik?.jadwal.poli;
    if (poli) this.realtime.siarkan([`poli:${poli.kode}`, 'admin', `booking:${b.kodeBooking}`], 'antrean', { kodeBooking: b.kodeBooking, poliKode: poli.kode, status: b.status });
    const unit = b.slotPenunjang?.unit;
    if (unit) this.realtime.siarkan([`unit:${unit.jenis}`, 'admin', `booking:${b.kodeBooking}`], 'penunjang', { kodeBooking: b.kodeBooking, unit: unit.kode, status: b.status });
  }

  // ───────────────────────── Buat booking poli ─────────────────────────

  async buatPoli(akunId: string, d: BuatBookingPoli, sumber: Sumber) {
    const pasien = await this.akun.pastikanMilik(akunId, d.pasienId);
    await this.cekBlokir(akunId);
    const sesi = await this.ambilSesi(d.sesiId);
    const penjamin = await this.validasiPenjamin(pasien, sesi, d.penjamin, d.noRujukan);

    const booking = await this.denganUlang(() =>
      this.prisma.$transaction(async (tx) => {
        await this.kunciPasien(tx, pasien.id);
        return this.pesanDalamTx(tx, {
          pasienId: pasien.id,
          akunId,
          sesiId: sesi.id,
          penjamin,
          noPolis: d.noPolis,
          keluhan: d.keluhan,
          sumber,
        });
      }),
    );
    await this.setelahDipesan(booking.id);
    return this.detailUntukAkun(akunId, booking.kodeBooking);
  }

  // ───────────────────────── Daftar & detail ─────────────────────────

  async daftarSaya(akunId: string, filter: 'aktif' | 'riwayat') {
    const pasienId = (await this.prisma.akunPasien.findMany({ where: { akunId }, select: { pasienId: true } })).map((p) => p.pasienId);
    const aktif = filter === 'aktif';
    const booking = await this.prisma.booking.findMany({
      where: { pasienId: { in: pasienId }, status: aktif ? { in: STATUS_AKTIF } : { notIn: STATUS_AKTIF } },
      include: INCLUDE_DETAIL,
      orderBy: [{ tanggal: aktif ? 'asc' : 'desc' }, { estimasiDilayani: aktif ? 'asc' : 'desc' }],
      take: aktif ? 50 : 100,
    });
    const aturan = await this.aturanBatal();
    const nama = await this.namaPetugas(booking);
    return booking.map((b) => this.peta(b, aturan, nama));
  }

  /** Daftar booking milik pasien tertentu (dipakai menu Hasil). */
  async daftarUntukPasien(pasienId: string[], f: { jenis: string[]; kecualiStatus: StatusBooking[] }) {
    const booking = await this.prisma.booking.findMany({
      where: { pasienId: { in: pasienId }, jenis: { in: f.jenis as Prisma.EnumJenisBookingFilter['in'] }, status: { notIn: f.kecualiStatus } },
      include: INCLUDE_DETAIL,
      orderBy: [{ tanggal: 'desc' }, { dibuatPada: 'desc' }],
      take: 100,
    });
    const [aturan, nama] = await Promise.all([this.aturanBatal(), this.namaPetugas(booking)]);
    return booking.map((b) => this.peta(b, aturan, nama));
  }

  /** Nama petugas & dokter validator untuk jejak hasil. */
  async namaPetugas(booking: { hasil: { diunggahOleh: string | null; validatorId: string | null; divalidasiOleh: string | null }[] }[]) {
    const id = new Set<string>();
    for (const b of booking) for (const h of b.hasil) [h.diunggahOleh, h.validatorId, h.divalidasiOleh].forEach((x) => x && id.add(x));
    if (!id.size) return new Map<string, string>();
    const p = await this.prisma.petugas.findMany({ where: { id: { in: [...id] } }, select: { id: true, nama: true } });
    return new Map(p.map((x) => [x.id, x.nama]));
  }

  async detailUntukAkun(akunId: string, kodeBooking: string) {
    const b = await this.ambilDetail(kodeBooking);
    await this.pastikanAksesAkun(akunId, b);
    const hasil = this.peta(b, await this.aturanBatal(), await this.namaPetugas([b]));
    return { ...hasil, antrean: await this.infoAntrean(b) };
  }

  // ───────────────────────── Batal ─────────────────────────

  /** Survei kepuasan pasien (P31): satu penilaian per kunjungan selesai, boleh diperbarui. */
  async survei(akunId: string, kodeBooking: string, nilai: number, komentar?: string) {
    const b = await this.ambilDetail(kodeBooking);
    await this.pastikanAksesAkun(akunId, b);
    if (b.status !== 'SELESAI') throw new GalatBisnis('BELUM_SELESAI', 'Penilaian bisa diberikan setelah kunjungan selesai dilayani.');
    const s = await this.prisma.survei.upsert({
      where: { bookingId: b.id },
      create: { bookingId: b.id, nilai, komentar: komentar || null },
      update: { nilai, komentar: komentar || null },
    });
    return { nilai: s.nilai, komentar: s.komentar };
  }

  async batalOlehAkun(akunId: string, kodeBooking: string, alasan: string) {
    const b = await this.ambilDetail(kodeBooking);
    await this.pastikanAksesAkun(akunId, b);
    const aturan = await this.aturanBatal();
    const cek = this.cekBatalUbah(b, aturan);
    if (!cek.bisaBatal) throw new GalatBisnis('TIDAK_BISA_BATAL', cek.alasanTidakBisa ?? 'Booking tidak bisa dibatalkan.');

    await this.batalkan(b, alasan, { akunId, catatan: alasan });
    return this.detailUntukAkun(akunId, kodeBooking);
  }

  /** Batal oleh petugas loket (alasan wajib). Boleh dari terjadwal, menunggu bayar, atau sudah check-in. */
  async batalOlehPetugas(kodeBooking: string, alasan: string, petugasId: string) {
    const b = await this.ambilDetail(kodeBooking);
    if (!['TERJADWAL', 'MENUNGGU_BAYAR', 'CHECK_IN'].includes(b.status)) {
      throw new GalatBisnis('TIDAK_BISA_BATAL', `Booking berstatus "${LABEL_STATUS_BOOKING[b.status]}" tidak bisa dibatalkan.`);
    }
    await this.batalkan(b, alasan, { petugasId, catatan: `Dibatalkan petugas: ${alasan}` });
    return { kodeBooking: b.kodeBooking, status: 'DIBATALKAN' as const };
  }

  /** Inti pembatalan: status + kuota, task ID BPJS, refund/tagihan, realtime, dan kabar ke pasien. */
  private async batalkan(b: BookingDetail, alasan: string, pelaku: Pelaku) {
    const perubahan = await this.prisma.$transaction((tx) => this.batalDalamTx(tx, b, alasan, pelaku));
    if (b.jenis === 'POLI') await this.status.kirimTaskBpjs(perubahan, b.penjamin.jenis === 'BPJS', alasan);
    this.siarkan({ ...b, status: 'DIBATALKAN' });
    let keteranganRefund = '';
    if (b.pembayaran?.status === 'BERHASIL' && b.pembayaran.referensi) {
      await this.payment.refund(b.pembayaran.referensi, b.pembayaran.jumlah);
      await this.prisma.pembayaran.update({ where: { id: b.pembayaran.id }, data: { status: 'REFUND', refundPada: jamSekarang() } });
      keteranganRefund = `Dana Rp${b.pembayaran.jumlah.toLocaleString('id-ID')} dikembalikan ke rekening asal dalam 3 hari kerja.`;
    } else if (b.pembayaran?.status === 'MENUNGGU') {
      await this.prisma.pembayaran.update({ where: { id: b.pembayaran.id }, data: { status: 'GAGAL' } });
    }
    await this.notifikasi.kirim({
      kode: 'BOOKING_BATAL',
      akunId: b.akunId,
      bookingId: b.id,
      variabel: {
        kode_booking: b.kodeBooking,
        layanan: this.namaLayanan(b),
        tanggal: formatTanggalPanjang(formatTanggal(b.tanggal)),
        keterangan_refund: keteranganRefund,
      },
    });
  }

  /** Petugas mengirim ulang tagihan pembayaran yang belum lunas. */
  async kirimUlangTagihan(kodeBooking: string) {
    const b = await this.ambilDetail(kodeBooking);
    if (b.status !== 'MENUNGGU_BAYAR' || b.pembayaran?.status !== 'MENUNGGU') {
      throw new GalatBisnis('TIDAK_MENUNGGU_BAYAR', 'Booking ini tidak sedang menunggu pembayaran.');
    }
    await this.notifikasi.kirim({
      kode: 'MENUNGGU_BAYAR',
      akunId: b.akunId,
      noHp: b.akunId ? null : b.pasien.noHp,
      bookingId: b.id,
      variabel: {
        nama: b.pasien.nama,
        jumlah: `Rp${b.pembayaran.jumlah.toLocaleString('id-ID')}`,
        layanan: this.namaLayanan(b),
        batas_bayar: jamWib(b.pembayaran.kedaluwarsaPada),
        kode_booking: b.kodeBooking,
      },
    });
    return { terkirim: true };
  }

  /**
   * Petugas membantu pasien yang booking poli-nya dibatalkan karena dokter cuti memilih jadwal
   * pengganti di poli yang sama. Booking baru tercatat "dipindah dari" booking lama.
   */
  async pindahOlehPetugas(kodeBooking: string, sesiBaruId: string, petugasId: string) {
    const lama = await this.ambilDetail(kodeBooking);
    if (lama.status !== 'DIBATALKAN' || !lama.sesiPraktik) {
      throw new GalatBisnis('TIDAK_BISA_PINDAH', 'Bantuan pindah jadwal hanya untuk booking poli yang dibatalkan rumah sakit.');
    }
    const sudah = await this.prisma.booking.findUnique({ where: { dipindahDariId: lama.id }, select: { kodeBooking: true } });
    if (sudah) throw new GalatBisnis('SUDAH_DIPINDAH', `Booking ini sudah dipindah ke ${sudah.kodeBooking}.`);
    const sesiBaru = await this.ambilSesi(sesiBaruId);
    if (sesiBaru.jadwal.poliId !== lama.sesiPraktik.jadwal.poliId) {
      throw new GalatBisnis('BEDA_POLI', 'Jadwal pengganti harus di poli yang sama.');
    }
    const penjamin = await this.validasiPenjamin(lama.pasien, sesiBaru, lama.penjamin.kode, lama.noRujukan ?? lama.noSuratKontrol ?? undefined);
    const baru = await this.denganUlang(() =>
      this.prisma.$transaction(async (tx) => {
        await this.kunciPasien(tx, lama.pasienId);
        const b = await this.pesanDalamTx(tx, {
          pasienId: lama.pasienId,
          akunId: lama.akunId,
          sesiId: sesiBaru.id,
          penjamin,
          noPolis: lama.noPolis ?? undefined,
          keluhan: lama.keluhan ?? undefined,
          sumber: 'LOKET',
          dipindahDariId: lama.id,
          jumlahUbah: lama.jumlahUbah,
        });
        await tx.riwayatStatus.updateMany({ where: { bookingId: b.id, dari: null }, data: { olehPetugasId: petugasId, catatan: `Jadwal pengganti dari ${lama.kodeBooking} (dokter cuti)` } });
        return b;
      }),
    );
    await this.setelahDipesan(baru.id);
    return { kodeBooking: baru.kodeBooking };
  }

  /** Batalkan booking & kembalikan kuota. Dipakai pasien, petugas, dan proses dokter cuti. */
  async batalDalamTx(
    tx: Tx,
    b: { id: string; kodeBooking: string; status: StatusBooking; sesiPraktikId: string | null; slotPenunjangId?: string | null; kuotaJkn: boolean },
    alasan: string,
    pelaku: Pelaku,
  ) {
    if (b.sesiPraktikId) {
      await tx.$queryRaw`SELECT id FROM sesi_praktik WHERE id = ${b.sesiPraktikId}::uuid FOR UPDATE`;
    }
    if (b.slotPenunjangId) await this.lepasSlotDalamTx(tx, b.slotPenunjangId);
    const perubahan = await this.status.ubahDalamTx(tx, b, 'DIBATALKAN', pelaku, { alasanBatal: alasan });
    if (b.sesiPraktikId) {
      const sesi = await tx.sesiPraktik.update({
        where: { id: b.sesiPraktikId },
        data: b.kuotaJkn ? { terpakaiJkn: { decrement: 1 } } : { terpakaiNonJkn: { decrement: 1 } },
      });
      if (sesi.status === 'PENUH') await tx.sesiPraktik.update({ where: { id: sesi.id }, data: { status: 'BUKA' } });
    }
    return perubahan;
  }

  /** Kembalikan satu kapasitas slot penunjang (batal, kedaluwarsa, pindah jadwal). */
  async lepasSlotDalamTx(tx: Tx, slotId: string) {
    await tx.$queryRaw`SELECT id FROM slot_penunjang WHERE id = ${slotId}::uuid FOR UPDATE`;
    const slot = await tx.slotPenunjang.update({ where: { id: slotId }, data: { terpakai: { decrement: 1 } } });
    if (slot.status === 'PENUH') await tx.slotPenunjang.update({ where: { id: slotId }, data: { status: 'BUKA' } });
  }

  // ───────────────────────── Ubah jadwal ─────────────────────────

  async ubahJadwal(akunId: string, kodeBooking: string, sesiBaruId: string) {
    const lama = await this.ambilDetail(kodeBooking);
    await this.pastikanAksesAkun(akunId, lama);
    const aturan = await this.aturanBatal();
    const cek = this.cekBatalUbah(lama, aturan);
    if (!cek.bisaUbah) throw new GalatBisnis('TIDAK_BISA_UBAH', cek.alasanTidakBisaUbah ?? 'Jadwal booking ini tidak bisa diubah.');
    if (!lama.sesiPraktik) throw new GalatBisnis('TIDAK_BISA_UBAH', 'Booking ini bukan pendaftaran poli.');
    if (sesiBaruId === lama.sesiPraktikId) throw new GalatBisnis('SESI_SAMA', 'Pilih jadwal yang berbeda dari jadwal sekarang.');

    const sesiBaru = await this.ambilSesi(sesiBaruId);
    if (sesiBaru.jadwal.poliId !== lama.sesiPraktik.jadwal.poliId) {
      throw new GalatBisnis('BEDA_POLI', 'Pindah jadwal hanya bisa ke poli yang sama. Untuk poli lain, buat pendaftaran baru.');
    }
    await this.cekBlokir(akunId);
    const penjamin = await this.validasiPenjamin(lama.pasien, sesiBaru, lama.penjamin.kode, lama.noRujukan ?? lama.noSuratKontrol ?? undefined);

    const { baru, batal } = await this.denganUlang(() =>
      this.prisma.$transaction(async (tx) => {
        await this.kunciPasien(tx, lama.pasienId);
        // Kunci kedua sesi dengan urutan tetap agar tidak saling menunggu (deadlock).
        for (const id of [lama.sesiPraktikId!, sesiBaru.id].sort()) {
          await tx.$queryRaw`SELECT id FROM sesi_praktik WHERE id = ${id}::uuid FOR UPDATE`;
        }
        const batal = await this.batalDalamTx(tx, lama, 'Pindah jadwal', { akunId, catatan: 'Pindah jadwal oleh pasien' });
        const baru = await this.pesanDalamTx(tx, {
          pasienId: lama.pasienId,
          akunId,
          sesiId: sesiBaru.id,
          penjamin,
          noPolis: lama.noPolis ?? undefined,
          keluhan: lama.keluhan ?? undefined,
          sumber: lama.sumber,
          dipindahDariId: lama.id,
          jumlahUbah: lama.jumlahUbah + 1,
        });
        return { baru, batal };
      }),
    );
    await this.status.kirimTaskBpjs(batal, lama.penjamin.jenis === 'BPJS', 'Pindah jadwal');
    await this.setelahDipesan(baru.id);
    return this.detailUntukAkun(akunId, baru.kodeBooking);
  }

  // ───────────────────────── Inti pemesanan ─────────────────────────

  /**
   * Pesan satu sesi di dalam transaksi. Baris sesi dikunci (SELECT … FOR UPDATE) sehingga
   * dua pasien yang memesan bersamaan tidak bisa melebihi kuota.
   */
  async pesanDalamTx(
    tx: Tx,
    p: {
      pasienId: string;
      akunId: string | null;
      sesiId: string;
      penjamin: PenjaminTervalidasi;
      noPolis?: string;
      keluhan?: string;
      sumber: Sumber;
      dipindahDariId?: string;
      jumlahUbah?: number;
    },
  ) {
    await tx.$queryRaw`SELECT id FROM sesi_praktik WHERE id = ${p.sesiId}::uuid FOR UPDATE`;
    const sesi = await tx.sesiPraktik.findUniqueOrThrow({
      where: { id: p.sesiId },
      include: { jadwal: { include: { poli: true } } },
    });

    const [maksAktif, maksPerPoli] = await Promise.all([
      this.pengaturan.ambil('booking.maks_aktif_per_pasien'),
      this.pengaturan.ambil('booking.maks_per_poli_per_hari'),
    ]);
    const aktif = await tx.booking.findMany({
      where: { pasienId: p.pasienId, status: { in: STATUS_AKTIF } },
      include: { sesiPraktik: { include: { jadwal: true } } },
    });
    const samaPoliHariItu = aktif.filter(
      (b) => b.tanggal.getTime() === sesi.tanggal.getTime() && b.sesiPraktik?.jadwal.poliId === sesi.jadwal.poliId,
    );
    if (samaPoliHariItu.length >= maksPerPoli) {
      throw new GalatBisnis(
        'SUDAH_TERDAFTAR',
        `Pasien sudah terdaftar di Poli ${sesi.jadwal.poli.nama} pada tanggal ini (${samaPoliHariItu[0].kodeBooking}).`,
        HttpStatus.CONFLICT,
        { kodeBooking: samaPoliHariItu[0].kodeBooking },
      );
    }
    if (aktif.length >= maksAktif) {
      throw new GalatBisnis('BATAS_BOOKING', `Maksimal ${maksAktif} pendaftaran aktif per pasien. Selesaikan atau batalkan yang lain dulu.`);
    }

    const online = p.sumber === 'APP' || p.sumber === 'WEB' || p.sumber === 'MOBILE_JKN';
    const jenis = p.penjamin.jenisKuota;
    let ket;
    if (online) {
      const terpakaiOnline = (await this.jadwal.terpakaiOnline([sesi.id], tx)).get(sesi.id)?.[jenis] ?? 0;
      ket = hitungKetersediaan(sesi, jenis, terpakaiOnline, await this.jadwal.aturan());
    } else {
      // Loket/kiosk boleh memakai seluruh kuota (termasuk porsi yang dicadangkan untuk loket).
      const kuota = jenis === 'JKN' ? sesi.kuotaJkn : sesi.kuotaNonJkn;
      const terpakai = jenis === 'JKN' ? sesi.terpakaiJkn : sesi.terpakaiNonJkn;
      const bisa = sesi.status === 'BUKA' && terpakai < kuota;
      ket = { bisaDipesan: bisa, alasan: bisa ? null : 'Kuota sesi penuh', sisa: kuota - terpakai };
    }
    if (!ket.bisaDipesan) {
      const penuh = ket.alasan?.toLowerCase().includes('kuota');
      throw new GalatBisnis(penuh ? 'KUOTA_PENUH' : 'SESI_TIDAK_TERSEDIA', `${ket.alasan}. Silakan pilih jadwal lain.`, HttpStatus.CONFLICT);
    }

    const urutan = sesi.urutanTerakhir + 1;
    const terpakaiJkn = sesi.terpakaiJkn + (jenis === 'JKN' ? 1 : 0);
    const terpakaiNonJkn = sesi.terpakaiNonJkn + (jenis === 'JKN' ? 0 : 1);
    await tx.sesiPraktik.update({
      where: { id: sesi.id },
      data: {
        urutanTerakhir: urutan,
        terpakaiJkn,
        terpakaiNonJkn,
        ...(terpakaiJkn >= sesi.kuotaJkn && terpakaiNonJkn >= sesi.kuotaNonJkn ? { status: 'PENUH' as const } : {}),
      },
    });

    const estimasi = new Date(waktuRs(sesi.tanggal, sesi.jamMulai).getTime() + (urutan - 1) * sesi.jadwal.durasiRataMenit * 60_000);
    const booking = await tx.booking.create({
      data: {
        kodeBooking: buatKodeBooking(),
        pasienId: p.pasienId,
        akunId: p.akunId,
        jenis: 'POLI',
        sesiPraktikId: sesi.id,
        tanggal: sesi.tanggal,
        penjaminId: p.penjamin.id,
        noPolis: p.noPolis,
        noRujukan: p.penjamin.noRujukan,
        noSuratKontrol: p.penjamin.noSuratKontrol,
        kuotaJkn: jenis === 'JKN',
        nomorAntrean: formatNomorAntrean(sesi.jadwal.kodeAntrean, urutan),
        urutan,
        urutanPanggil: urutan * 10,
        estimasiDilayani: estimasi,
        status: 'TERJADWAL',
        sumber: p.sumber,
        keluhan: p.keluhan,
        dipindahDariId: p.dipindahDariId,
        jumlahUbah: p.jumlahUbah ?? 0,
        dibuatPada: jamSekarang(),
      },
    });
    await tx.riwayatStatus.create({
      data: {
        bookingId: booking.id,
        dari: null,
        ke: 'TERJADWAL',
        waktu: jamSekarang(),
        olehAkunId: p.akunId,
        catatan: p.dipindahDariId ? 'Pindah jadwal' : `Daftar via ${p.sumber}`,
      },
    });
    return booking;
  }

  /** Setelah booking tersimpan: kirim antrean ke BPJS (bila JKN) dan notifikasi ke pasien. */
  private async setelahDipesan(bookingId: string) {
    const b = await this.prisma.booking.findUniqueOrThrow({ where: { id: bookingId }, include: INCLUDE_DETAIL });
    const sesi = b.sesiPraktik!;
    const dokter = sesi.dokterPengganti ?? sesi.jadwal.dokter;
    this.siarkan(b);

    if (b.penjamin.jenis === 'BPJS') {
      try {
        await this.antreanBpjs.tambahAntrean({
          kodeBooking: b.kodeBooking,
          noKartu: b.pasien.noBpjs!,
          nik: b.pasien.nik,
          noHp: b.pasien.noHp,
          kodePoli: sesi.jadwal.poli.kodeBpjs ?? sesi.jadwal.poli.kode,
          namaPoli: sesi.jadwal.poli.nama,
          namaDokter: dokter.nama,
          tanggal: b.tanggal,
          jamPraktik: `${sesi.jamMulai}-${sesi.jamSelesai}`,
          nomorAntrean: b.nomorAntrean!,
          angkaAntrean: b.urutan!,
          estimasiDilayani: b.estimasiDilayani!,
          sisaKuotaJkn: sesi.kuotaJkn - sesi.terpakaiJkn,
          kuotaJkn: sesi.kuotaJkn,
          sisaKuotaNonJkn: sesi.kuotaNonJkn - sesi.terpakaiNonJkn,
          kuotaNonJkn: sesi.kuotaNonJkn,
        });
      } catch (e) {
        this.log.warn(`Antrean BPJS ${b.kodeBooking} gagal dikirim: ${e instanceof Error ? e.message : e}`);
      }
    }

    const bukaMenit = await this.pengaturan.ambil('checkin.buka_menit_sebelum');
    await this.notifikasi.kirim({
      kode: 'BOOKING_BERHASIL',
      akunId: b.akunId,
      bookingId: b.id,
      variabel: {
        nama: b.pasien.nama,
        layanan: this.namaLayanan(b),
        dokter: dokter.nama,
        tanggal: formatTanggalPanjang(formatTanggal(b.tanggal)),
        kode_booking: b.kodeBooking,
        nomor_antrean: b.nomorAntrean,
        estimasi: jamWib(b.estimasiDilayani!),
        jam_checkin: jamWib(new Date(b.estimasiDilayani!.getTime() - bukaMenit * 60_000)),
      },
    });
  }

  // ───────────────────────── Validasi ─────────────────────────

  private async ambilSesi(id: string) {
    const sesi = await this.prisma.sesiPraktik.findUnique({ where: { id }, include: { jadwal: { include: { poli: true, dokter: true } } } });
    if (!sesi) throw tidakDitemukan('Jadwal');
    return sesi;
  }

  private async cekBlokir(akunId: string) {
    const akun = await this.prisma.akun.findUniqueOrThrow({ where: { id: akunId } });
    if (akun.diblokirSampai && akun.diblokirSampai > new Date()) {
      throw new GalatBisnis(
        'AKUN_DIBLOKIR',
        `Pendaftaran online dibatasi sampai ${formatTanggalPanjang(formatTanggal(hariIniRs(akun.diblokirSampai)))} karena beberapa kali tidak hadir. Silakan daftar langsung di loket.`,
        HttpStatus.FORBIDDEN,
      );
    }
  }

  /** Validasi penjamin. Untuk BPJS: kepesertaan aktif + rujukan/surat kontrol yang cocok (docs/03 §2). */
  async validasiPenjamin(
    pasien: { noBpjs: string | null },
    sesi: { tanggal: Date; jadwal: { poli: { kode: string; nama: string } } },
    kodePenjamin: string,
    noRujukan?: string,
  ): Promise<PenjaminTervalidasi> {
    const penjamin = await this.prisma.penjamin.findUnique({ where: { kode: kodePenjamin.toUpperCase() } });
    if (!penjamin || !penjamin.aktif) throw new GalatBisnis('PENJAMIN_TIDAK_VALID', 'Penjamin tidak dikenal.');
    const jenisKuota: JenisKuota = penjamin.jenis === 'BPJS' ? 'JKN' : 'NON_JKN';
    if (penjamin.jenis !== 'BPJS') return { id: penjamin.id, jenis: penjamin.jenis, jenisKuota, noRujukan: null, noSuratKontrol: null };

    if (!pasien.noBpjs) {
      throw new GalatBisnis('BPJS_TIDAK_ADA', 'Nomor BPJS pasien belum tercatat. Lengkapi di loket atau daftar sebagai pasien umum.', 422, { saran: 'UMUM' });
    }
    const peserta = await this.vclaim.cekPeserta(pasien.noBpjs);
    if (!peserta) throw new GalatBisnis('BPJS_TIDAK_DITEMUKAN', 'Nomor BPJS tidak ditemukan di sistem BPJS Kesehatan.', 422, { saran: 'UMUM' });
    if (peserta.status !== 'AKTIF') {
      throw new GalatBisnis(
        'BPJS_TIDAK_AKTIF',
        `Kepesertaan BPJS tidak aktif${peserta.keteranganStatus ? ` (${peserta.keteranganStatus})` : ''}. Anda tetap bisa mendaftar sebagai pasien umum.`,
        422,
        { saran: 'UMUM', keterangan: peserta.keteranganStatus },
      );
    }
    if (!noRujukan) throw new GalatBisnis('RUJUKAN_WAJIB', 'Pilih rujukan atau surat kontrol yang akan dipakai.');
    const r = await this.vclaim.cariRujukan(noRujukan);
    if (!r || r.noKartu !== pasien.noBpjs) throw new GalatBisnis('RUJUKAN_TIDAK_VALID', 'Nomor rujukan tidak ditemukan untuk peserta ini.');

    const poli = sesi.jadwal.poli;
    const cocokPoli = r.poliTujuan === poli.kode || (r.poliTujuan === 'OG' && poli.kode === 'OS');
    if (!cocokPoli) {
      const tujuan = await this.prisma.poli.findUnique({ where: { kode: r.poliTujuan } });
      throw new GalatBisnis('RUJUKAN_BEDA_POLI', `Rujukan ini untuk Poli ${tujuan?.nama ?? r.poliTujuan}, bukan Poli ${poli.nama}.`);
    }
    if (r.jenis === 'SURAT_KONTROL') {
      if (!r.tglRencana || r.tglRencana.getTime() !== sesi.tanggal.getTime()) {
        const tgl = r.tglRencana ? formatTanggalPanjang(formatTanggal(r.tglRencana)) : '-';
        throw new GalatBisnis('TANGGAL_KONTROL', `Surat kontrol ini untuk tanggal ${tgl}. Pilih jadwal pada tanggal tersebut.`, 422, {
          tanggal: r.tglRencana ? formatTanggal(r.tglRencana) : null,
        });
      }
      return { id: penjamin.id, jenis: penjamin.jenis, jenisKuota, noRujukan: null, noSuratKontrol: r.noRujukan };
    }
    const berlakuSampai = tambahHari(r.tglRujukan, await this.pengaturan.ambil('bpjs.rujukan_berlaku_hari'));
    if (sesi.tanggal > berlakuSampai) {
      throw new GalatBisnis(
        'RUJUKAN_KEDALUWARSA',
        `Rujukan hanya berlaku sampai ${formatTanggalPanjang(formatTanggal(berlakuSampai))}. Minta rujukan baru ke ${r.asalFaskes}.`,
      );
    }
    return { id: penjamin.id, jenis: penjamin.jenis, jenisKuota, noRujukan: r.noRujukan, noSuratKontrol: null };
  }

  // ───────────────────────── Bantuan ─────────────────────────

  private kunciPasien(tx: Tx, pasienId: string) {
    return tx.$queryRaw`SELECT id FROM pasien WHERE id = ${pasienId}::uuid FOR UPDATE`;
  }

  /** Ulangi bila kode booking acak kebetulan bentrok (sangat jarang). */
  private async denganUlang<T>(kerja: () => Promise<T>): Promise<T> {
    for (let i = 0; ; i++) {
      try {
        return await kerja();
      } catch (e) {
        const bentrokKode =
          e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002' && JSON.stringify(e.meta).includes('kode_booking');
        if (!bentrokKode || i >= 2) throw e;
      }
    }
  }

  private async ambilDetail(kodeBooking: string): Promise<BookingDetail> {
    const b = await this.prisma.booking.findUnique({ where: { kodeBooking: kodeBooking.toUpperCase() }, include: INCLUDE_DETAIL });
    if (!b) throw tidakDitemukan('Booking');
    return b;
  }

  private async pastikanAksesAkun(akunId: string, b: { pasienId: string }) {
    const t = await this.prisma.akunPasien.findUnique({ where: { akunId_pasienId: { akunId, pasienId: b.pasienId } } });
    if (!t) throw dilarang('Booking ini bukan milik pasien di akun Anda.');
  }

  private async aturanBatal() {
    const [minJam, maksUbah, bukaMenit] = await Promise.all([
      this.pengaturan.ambil('batal.min_jam_sebelum'),
      this.pengaturan.ambil('ubah.maks_kali'),
      this.pengaturan.ambil('checkin.buka_menit_sebelum'),
    ]);
    return { minJam, maksUbah, bukaMenit, sekarang: jamSekarang() };
  }

  private cekBatalUbah(b: BookingDetail, a: Awaited<ReturnType<BookingService['aturanBatal']>>) {
    const mulai = b.sesiPraktik ? waktuRs(b.tanggal, b.sesiPraktik.jamMulai) : b.estimasiDilayani ?? b.tanggal;
    const batas = new Date(mulai.getTime() - a.minJam * 3_600_000);
    const statusBoleh = b.status === 'TERJADWAL' || b.status === 'MENUNGGU_BAYAR';
    const lewatBatas = a.sekarang > batas;
    const alasanTidakBisa = !statusBoleh
      ? `Booking berstatus "${LABEL_STATUS_BOOKING[b.status]}".`
      : lewatBatas
        ? `Pembatalan online paling lambat ${a.minJam} jam sebelum jadwal. Silakan hubungi customer care.`
        : null;
    const alasanTidakBisaUbah =
      alasanTidakBisa ??
      (b.status !== 'TERJADWAL'
        ? 'Selesaikan pembayaran terlebih dahulu.'
        : b.jumlahUbah >= a.maksUbah
          ? `Jadwal sudah diubah ${a.maksUbah} kali. Batalkan dan buat pendaftaran baru.`
          : null);
    return {
      bisaBatal: alasanTidakBisa === null,
      bisaUbah: alasanTidakBisaUbah === null && b.jenis === 'POLI',
      batasBatal: batas,
      alasanTidakBisa,
      alasanTidakBisaUbah,
    };
  }

  namaLayanan(b: BookingDetail) {
    if (b.sesiPraktik) return `Poli ${b.sesiPraktik.jadwal.poli.nama}`;
    if (b.paketMcu) return b.paketMcu.nama;
    if (b.paketTerapi) return `${b.paketTerapi.layanan.nama} (sesi ${b.sesiKe})`;
    if (b.item.length) return b.item.map((i) => i.layanan.nama).join(', ');
    return b.slotPenunjang?.unit.nama ?? b.jenis;
  }

  /** Jejak lima cap hasil (docs/desain/usulan-desain-t4.html). */
  jejak(b: BookingDetail, nama: Map<string, string>) {
    if (!(JENIS_BERHASIL as readonly string[]).includes(b.jenis)) return null;
    const h = b.hasil[0] ?? null;
    const terdaftar = b.riwayat.find((x) => x.ke === 'TERJADWAL')?.waktu ?? b.dibuatPada;
    const unggah = h && h.status !== 'DIKEMBALIKAN' ? h : null;
    const lokasi = b.slotPenunjang?.unit.lokasi ?? null;
    return [
      { kunci: 'TERDAFTAR', label: 'Terdaftar', waktu: terdaftar, ket: b.pembayaran?.dibayarPada ? 'Lunas' : null },
      { kunci: 'DIPERIKSA', label: LABEL_CAP_DIPERIKSA[b.jenis as keyof typeof LABEL_CAP_DIPERIKSA], waktu: b.selesaiPada, ket: lokasi },
      {
        kunci: 'DIUNGGAH',
        label: 'Hasil diunggah',
        waktu: unggah?.diunggahPada ?? null,
        ket: unggah?.diunggahOleh ? nama.get(unggah.diunggahOleh) ?? null : h?.status === 'DIKEMBALIKAN' ? 'Sedang diperbaiki petugas' : null,
      },
      {
        kunci: 'DIVALIDASI',
        label: 'Divalidasi dokter',
        waktu: unggah?.divalidasiPada ?? null,
        ket: unggah ? nama.get(unggah.divalidasiOleh ?? unggah.validatorId ?? '') ?? null : null,
      },
      { kunci: 'TERBIT', label: 'Terbit di HP', waktu: unggah?.terbitPada ?? null, ket: unggah?.terbitPada ? null : 'Anda dikabari lewat WhatsApp' },
    ];
  }

  /** Posisi antrean live untuk layar "antrean saya" (P17). */
  private async infoAntrean(b: BookingDetail) {
    if (!b.sesiPraktik || !b.urutan || !STATUS_AKTIF.includes(b.status)) return null;
    const sesi = b.sesiPraktik;
    const sedangDipanggil = sesi.nomorDipanggil ? formatNomorAntrean(sesi.jadwal.kodeAntrean, sesi.nomorDipanggil) : null;
    const diDepan = await hitungDiDepan(this.prisma, b);
    return {
      hariIni: formatTanggal(b.tanggal) === formatTanggal(hariIniRs()),
      sedangDipanggil,
      nomorAnda: b.nomorAntrean,
      antreanDiDepan: diDepan,
      giliranAnda: b.status === 'DIPANGGIL',
      perkiraanMenit: diDepan * sesi.jadwal.durasiRataMenit,
    };
  }

  /** Bentuk data booking yang dikirim ke aplikasi. */
  peta(b: BookingDetail, a: Awaited<ReturnType<BookingService['aturanBatal']>>, nama: Map<string, string> = new Map()) {
    const sesi = b.sesiPraktik;
    const dokter = sesi ? (sesi.dokterPengganti ?? sesi.jadwal.dokter) : null;
    const cek = this.cekBatalUbah(b, a);
    const tgl = formatTanggal(b.tanggal);
    return {
      id: b.id,
      kodeBooking: b.kodeBooking,
      jenis: b.jenis,
      status: b.status,
      labelStatus: LABEL_STATUS_BOOKING[b.status],
      tanggal: tgl,
      tanggalTeks: formatTanggalPanjang(tgl),
      hari: NAMA_HARI[hariIso(b.tanggal)],
      pasien: { id: b.pasien.id, nama: b.pasien.nama, noRm: b.pasien.noRm, statusVerifikasi: b.pasien.statusVerifikasi },
      penjamin: { kode: b.penjamin.kode, nama: b.penjamin.nama, jenis: b.penjamin.jenis },
      noRujukan: b.noRujukan,
      noSuratKontrol: b.noSuratKontrol,
      noSep: b.noSep,
      nomorAntrean: b.nomorAntrean,
      urutan: b.urutan,
      estimasiDilayani: b.estimasiDilayani,
      estimasiJam: b.estimasiDilayani ? jamWib(b.estimasiDilayani) : null,
      checkInMulai: b.estimasiDilayani ? new Date(b.estimasiDilayani.getTime() - a.bukaMenit * 60_000) : null,
      layanan: sesi
        ? {
            poli: { kode: sesi.jadwal.poli.kode, nama: sesi.jadwal.poli.nama, lokasi: sesi.jadwal.poli.lokasi },
            dokter: { id: dokter!.id, nama: dokter!.nama, spesialisasi: dokter!.spesialisasi, pengganti: Boolean(sesi.dokterPengganti) },
            jenisKlinik: sesi.jadwal.jenisKlinik,
            labelKlinik: LABEL_JENIS_KLINIK[sesi.jadwal.jenisKlinik],
            jamPraktik: `${sesi.jamMulai}–${sesi.jamSelesai}`,
          }
        : null,
      penunjang: b.slotPenunjang
        ? {
            unit: { kode: b.slotPenunjang.unit.kode, nama: b.slotPenunjang.unit.nama, jenis: b.slotPenunjang.unit.jenis, lokasi: b.slotPenunjang.unit.lokasi },
            nama: this.namaLayanan(b),
            jam: b.slotPenunjang.unit.tanpaSlotJam ? null : b.slotPenunjang.jamMulai,
            jamBuka: `${b.slotPenunjang.jamMulai}–${b.slotPenunjang.jamSelesai}`,
            tanpaSlotJam: b.slotPenunjang.unit.tanpaSlotJam,
            item: b.item.map((i) => ({ kode: i.layanan.kode, nama: i.layanan.nama, harga: i.harga, puasaJam: i.layanan.lamaPuasaJam, persiapan: i.layanan.persiapan })),
            paketMcu: b.paketMcu ? { kode: b.paketMcu.kode, nama: b.paketMcu.nama, persiapan: b.paketMcu.persiapan } : null,
            terapi: b.paketTerapi ? { paketId: b.paketTerapi.id, sesiKe: b.sesiKe, jumlahSesi: b.paketTerapi.jumlahSesi } : null,
            dikonfirmasiPada: b.dikonfirmasiPada,
          }
        : null,
      totalBiaya: b.totalBiaya,
      pembayaran: b.pembayaran
        ? {
            status: b.pembayaran.status,
            jumlah: b.pembayaran.jumlah,
            metode: b.pembayaran.metode,
            kodeBayar: b.pembayaran.kodeBayar,
            kedaluwarsaPada: b.pembayaran.kedaluwarsaPada,
            dibayarPada: b.pembayaran.dibayarPada,
          }
        : null,
      jejak: this.jejak(b, nama),
      hasilId: b.hasil[0]?.status === 'TERVALIDASI' ? b.hasil[0].id : null,
      hasil: b.hasil[0] ? { nomor: b.hasil[0].nomor, judul: b.hasil[0].judul, status: b.hasil[0].status } : null,
      keluhan: b.keluhan,
      sumber: b.sumber,
      jumlahUbah: b.jumlahUbah,
      alasanBatal: b.alasanBatal,
      bisaBatal: cek.bisaBatal,
      bisaUbah: cek.bisaUbah,
      batasBatal: cek.batasBatal,
      dibuatPada: b.dibuatPada,
      riwayat: b.riwayat.map((r) => ({ ke: r.ke, label: LABEL_STATUS_BOOKING[r.ke], waktu: r.waktu, taskIdBpjs: r.taskIdBpjs, catatan: r.catatan })),
    };
  }
}

export type PenjaminTervalidasi = {
  id: string;
  jenis: 'UMUM' | 'BPJS' | 'ASURANSI' | 'PERUSAHAAN';
  jenisKuota: JenisKuota;
  noRujukan: string | null;
  noSuratKontrol: string | null;
};

export type { PerubahanStatus };
