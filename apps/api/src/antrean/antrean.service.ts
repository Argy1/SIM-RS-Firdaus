import { HttpStatus, Inject, Injectable, Logger } from '@nestjs/common';
import { formatNomorAntrean, formatTanggalPanjang, type StatusBooking } from '@firdaus/shared';
import type { Prisma } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { PengaturanService } from '../common/pengaturan.service';
import { GalatBisnis, tidakDitemukan } from '../common/galat';
import { formatTanggal, hariIniRs, sekarang as jamSekarang, waktuRs } from '../common/waktu';
import { RealtimeGateway } from '../realtime/realtime.gateway';
import { NotifikasiService } from '../notifikasi/notifikasi.service';
import { VCLAIM, type VclaimAdapter } from '../integrasi/kontrak';
import { StatusService, type Pelaku, type PerubahanStatus } from '../booking/status.service';
import { hitungDiDepan } from './posisi';

type Tx = Prisma.TransactionClient;

const INCLUDE_BOOKING = {
  pasien: true,
  penjamin: true,
  akun: true,
  sesiPraktik: { include: { jadwal: { include: { poli: true, dokter: true } }, dokterPengganti: true } },
} satisfies Prisma.BookingInclude;
type BookingLengkap = Prisma.BookingGetPayload<{ include: typeof INCLUDE_BOOKING }>;

export const lantaiDari = (lokasi: string | null | undefined) => Number(/Lantai\s*(\d+)/i.exec(lokasi ?? '')?.[1] ?? 1);
const ruangDari = (lokasi: string | null | undefined) => /Ruang\s*([\w-]+)/i.exec(lokasi ?? '')?.[1] ?? lokasi ?? '-';

const jamWib = (d: Date) =>
  new Intl.DateTimeFormat('id-ID', { timeZone: 'Asia/Jakarta', hour: '2-digit', minute: '2-digit', hour12: false }).format(d).replace(':', '.');

/**
 * Alur antrean hari kunjungan: check-in (kiosk/loket), panggil, panggil ulang,
 * lewati, layani, selesai, tidak hadir. Setiap perubahan disiarkan realtime ke
 * papan perawat, TV ruang tunggu, dan karcis pasien.
 */
@Injectable()
export class AntreanService {
  private readonly log = new Logger('Antrean');

  constructor(
    private readonly prisma: PrismaService,
    private readonly pengaturan: PengaturanService,
    private readonly status: StatusService,
    private readonly notifikasi: NotifikasiService,
    private readonly realtime: RealtimeGateway,
    @Inject(VCLAIM) private readonly vclaim: VclaimAdapter,
  ) {}

  // ───────────────────────── Papan perawat ─────────────────────────

  async papan(poliKode: string) {
    const poli = await this.prisma.poli.findUnique({ where: { kode: poliKode.toUpperCase() } });
    if (!poli) throw tidakDitemukan('Poli');
    const hariIni = hariIniRs();
    const sesi = await this.prisma.sesiPraktik.findMany({
      where: { tanggal: hariIni, jadwal: { poliId: poli.id } },
      include: {
        jadwal: { include: { dokter: true } },
        dokterPengganti: true,
        booking: { where: { status: { notIn: ['DIBATALKAN', 'KEDALUWARSA'] } }, include: { pasien: true, penjamin: true } },
      },
      orderBy: { jamMulai: 'asc' },
    });
    const sekarang = jamSekarang();
    return {
      poli: { kode: poli.kode, nama: poli.nama, lokasi: poli.lokasi },
      tanggal: formatTanggal(hariIni),
      sesi: sesi.map((s) => {
        const urut = (a: { urutanPanggil: number | null; urutan: number | null }, b: typeof a) =>
          (a.urutanPanggil ?? (a.urutan ?? 0) * 10) - (b.urutanPanggil ?? (b.urutan ?? 0) * 10);
        const stub = (b: (typeof s.booking)[number]) => ({
          kodeBooking: b.kodeBooking,
          nomorAntrean: b.nomorAntrean,
          urutan: b.urutan,
          status: b.status,
          nama: b.pasien.nama,
          pasienBaru: b.pasien.statusVerifikasi !== 'TERVERIFIKASI',
          penjamin: b.penjamin.jenis === 'BPJS' ? 'BPJS' : b.penjamin.jenis === 'UMUM' ? 'Umum' : b.penjamin.nama,
          sumber: b.sumber,
          noSep: b.noSep,
          estimasiJam: b.estimasiDilayani ? jamWib(b.estimasiDilayani) : null,
          checkInPada: b.checkInPada,
          dipanggilPada: b.dipanggilPada,
          mulaiLayanPada: b.mulaiLayanPada,
          selesaiPada: b.selesaiPada,
          jumlahPanggil: b.jumlahPanggil,
          dilewati: b.status === 'CHECK_IN' && b.jumlahPanggil > 0,
        });
        const grup = (st: StatusBooking[]) => s.booking.filter((b) => st.includes(b.status)).sort(urut).map(stub);
        const menunggu = grup(['CHECK_IN']);
        const selesai = s.booking.filter((b) => b.status === 'SELESAI' || b.status === 'TIDAK_HADIR');
        const durasi = selesai
          .filter((b) => b.mulaiLayanPada && b.selesaiPada)
          .map((b) => (b.selesaiPada!.getTime() - b.mulaiLayanPada!.getTime()) / 60000);
        const dokter = s.dokterPengganti ?? s.jadwal.dokter;
        return {
          sesiId: s.id,
          kodeAntrean: s.jadwal.kodeAntrean,
          dokter: { nama: dokter.nama, pengganti: Boolean(s.dokterPengganti) },
          jamMulai: s.jamMulai,
          jamSelesai: s.jamSelesai,
          status: s.status,
          berjalan: waktuRs(s.tanggal, s.jamMulai) <= sekarang && sekarang <= waktuRs(s.tanggal, s.jamSelesai),
          sedangDipanggil: s.nomorDipanggil ? formatNomorAntrean(s.jadwal.kodeAntrean, s.nomorDipanggil) : null,
          berikutnya: menunggu[0]?.nomorAntrean ?? null,
          terdaftar: s.booking.length,
          rataLayanMenit: durasi.length ? Math.round(durasi.reduce((a, b) => a + b, 0) / durasi.length) : s.jadwal.durasiRataMenit,
          lajur: {
            belum: grup(['TERJADWAL', 'MENUNGGU_BAYAR']),
            menunggu,
            dipanggil: grup(['DIPANGGIL', 'DILAYANI']),
            selesai: s.booking
              .filter((b) => b.status === 'SELESAI' || b.status === 'TIDAK_HADIR')
              .sort((a, b) => (b.selesaiPada ?? b.diubahPada).getTime() - (a.selesaiPada ?? a.diubahPada).getTime())
              .map(stub),
          },
        };
      }),
    };
  }

  // ───────────────────────── Aksi perawat ─────────────────────────

  async panggilBerikutnya(sesiId: string, petugasId: string) {
    const hasil = await this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM sesi_praktik WHERE id = ${sesiId}::uuid FOR UPDATE`;
      const calon = await tx.booking.findFirst({
        where: { sesiPraktikId: sesiId, status: 'CHECK_IN' },
        orderBy: [{ urutanPanggil: { sort: 'asc', nulls: 'last' } }, { urutan: 'asc' }],
      });
      if (!calon) throw new GalatBisnis('ANTREAN_KOSONG', 'Belum ada pasien yang sudah check-in di sesi ini.', HttpStatus.CONFLICT);
      const p = await this.status.ubahDalamTx(tx, calon, 'DIPANGGIL', { petugasId, catatan: 'Dipanggil' }, { jumlahPanggil: { increment: 1 } });
      await tx.sesiPraktik.update({ where: { id: sesiId }, data: { nomorDipanggil: calon.urutan } });
      return { perubahan: p, kodeBooking: calon.kodeBooking };
    });
    await this.setelahBerubah(hasil.kodeBooking, hasil.perubahan, { panggil: true });
    await this.kabariGiliranDekat(sesiId);
    return this.papanSesi(sesiId);
  }

  async panggilUlang(kode: string, petugasId: string) {
    const b = await this.ambil(kode);
    if (b.status !== 'DIPANGGIL') throw new GalatBisnis('BUKAN_DIPANGGIL', 'Hanya pasien yang sedang dipanggil yang bisa dipanggil ulang.', HttpStatus.CONFLICT);
    await this.prisma.$transaction([
      this.prisma.booking.update({ where: { id: b.id }, data: { jumlahPanggil: { increment: 1 }, dipanggilPada: jamSekarang() } }),
      this.prisma.sesiPraktik.update({ where: { id: b.sesiPraktikId! }, data: { nomorDipanggil: b.urutan } }),
      this.prisma.riwayatStatus.create({ data: { bookingId: b.id, dari: 'DIPANGGIL', ke: 'DIPANGGIL', olehPetugasId: petugasId, catatan: `Panggil ulang ke-${b.jumlahPanggil + 1}`, waktu: jamSekarang() } }),
    ]);
    await this.setelahBerubah(b.kodeBooking, null, { panggil: true });
    return this.papanSesi(b.sesiPraktikId!);
  }

  /** Pasien tidak ada saat dipanggil: kembali ke antrean, disisipkan beberapa nomor kemudian. */
  async lewati(kode: string, petugasId: string) {
    const b = await this.ambil(kode);
    const sisip = await this.pengaturan.ambil('antrean.sisip_setelah_nomor');
    const perubahan = await this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM sesi_praktik WHERE id = ${b.sesiPraktikId}::uuid FOR UPDATE`;
      const antre = await tx.booking.findMany({
        where: { sesiPraktikId: b.sesiPraktikId, status: 'CHECK_IN' },
        orderBy: [{ urutanPanggil: { sort: 'asc', nulls: 'last' } }, { urutan: 'asc' }],
        take: sisip,
      });
      const patokan = antre.at(-1);
      const urutanPanggil = patokan ? (patokan.urutanPanggil ?? (patokan.urutan ?? 0) * 10) + 5 : (b.urutan ?? 0) * 10;
      return this.status.ubahDalamTx(tx, b, 'CHECK_IN', { petugasId, catatan: 'Tidak ada saat dipanggil, dilewati' }, { urutanPanggil });
    });
    await this.setelahBerubah(b.kodeBooking, perubahan);
    return this.papanSesi(b.sesiPraktikId!);
  }

  async ubah(kode: string, ke: 'DILAYANI' | 'SELESAI' | 'TIDAK_HADIR', petugasId: string) {
    const b = await this.ambil(kode);
    const perubahan = await this.prisma.$transaction((tx) =>
      this.status.ubahDalamTx(tx, b, ke, { petugasId, catatan: ke === 'TIDAK_HADIR' ? 'Ditandai tidak hadir oleh petugas' : null }),
    );
    await this.setelahBerubah(b.kodeBooking, perubahan);
    return this.papanSesi(b.sesiPraktikId!);
  }

  private async papanSesi(sesiId: string) {
    const s = await this.prisma.sesiPraktik.findUniqueOrThrow({ where: { id: sesiId }, include: { jadwal: { include: { poli: true } } } });
    const p = await this.papan(s.jadwal.poli.kode);
    return p.sesi.find((x) => x.sesiId === sesiId);
  }

  // ───────────────────────── Check-in ─────────────────────────

  /** Data booking untuk layar konfirmasi kiosk (nama & RM disamarkan sebagian). */
  async cariUntukKiosk(kode: string) {
    const b = await this.ambil(kode);
    const cek = await this.cekCheckIn(b);
    const sesi = b.sesiPraktik!;
    const dokter = sesi.dokterPengganti ?? sesi.jadwal.dokter;
    return {
      kodeBooking: b.kodeBooking,
      nama: b.pasien.nama,
      noRm: b.pasien.noRm ? `${b.pasien.noRm.slice(0, 2)}••${b.pasien.noRm.slice(-2)}` : null,
      tglLahir: formatTanggalPanjang(formatTanggal(b.pasien.tglLahir)).split(', ')[1],
      poli: sesi.jadwal.poli.nama,
      dokter: dokter.nama,
      tanggal: formatTanggal(b.tanggal),
      jamPraktik: `${sesi.jamMulai}–${sesi.jamSelesai}`.replace(/:/g, '.'),
      penjamin: b.penjamin.jenis === 'BPJS' ? `BPJS${b.noSuratKontrol ? ' · surat kontrol' : b.noRujukan ? ' · rujukan aktif' : ''}` : b.penjamin.nama,
      status: b.status,
      nomorAntrean: b.nomorAntrean,
      ...cek,
    };
  }

  private async cekCheckIn(b: BookingLengkap) {
    const bukaMenit = await this.pengaturan.ambil('checkin.buka_menit_sebelum');
    const sesi = b.sesiPraktik!;
    const mulai = new Date((b.estimasiDilayani ?? waktuRs(b.tanggal, sesi.jamMulai)).getTime() - bukaMenit * 60_000);
    const tutup = waktuRs(b.tanggal, sesi.jamSelesai);
    const sekarang = jamSekarang();
    let kode: string | null = null;
    let alasan: string | null = null;
    if (['CHECK_IN', 'DIPANGGIL', 'DILAYANI'].includes(b.status)) {
      kode = 'SUDAH_CHECKIN';
      alasan = 'Anda sudah check-in. Silakan menunggu panggilan.';
    } else if (b.status === 'MENUNGGU_BAYAR') {
      kode = 'BELUM_BAYAR';
      alasan = 'Pembayaran belum selesai. Selesaikan di aplikasi atau di kasir.';
    } else if (b.status !== 'TERJADWAL') {
      kode = 'TIDAK_AKTIF';
      alasan = 'Booking ini sudah tidak aktif.';
    } else if (formatTanggal(b.tanggal) !== formatTanggal(hariIniRs())) {
      kode = 'BUKAN_HARI_INI';
      alasan = `Jadwal Anda ${formatTanggalPanjang(formatTanggal(b.tanggal))}. Check-in hanya di hari kunjungan.`;
    } else if (sekarang < mulai) {
      kode = 'BELUM_DIBUKA';
      alasan = `Check-in dibuka mulai pukul ${jamWib(mulai)}.`;
    } else if (sekarang > tutup) {
      kode = 'SESI_BERAKHIR';
      alasan = 'Sesi praktik sudah berakhir. Silakan ke loket admisi.';
    }
    return { bisaCheckIn: kode === null, kodeAlasan: kode, alasan, checkInMulai: jamWib(mulai) };
  }

  /**
   * Check-in pasien. Dari kiosk, jendela waktu ditegakkan; petugas loket boleh
   * memaksa (mis. pasien datang terlambat). BPJS: SEP diterbitkan saat check-in.
   */
  async checkIn(kode: string, asal: 'KIOSK' | 'LOKET', pelaku: Pelaku = {}) {
    const b = await this.ambil(kode);
    const cek = await this.cekCheckIn(b);
    if (!cek.bisaCheckIn && !(asal === 'LOKET' && ['BELUM_DIBUKA', 'SESI_BERAKHIR'].includes(cek.kodeAlasan!))) {
      if (asal === 'KIOSK' && cek.kodeAlasan !== 'SUDAH_CHECKIN') {
        await this.prisma.auditLog.create({
          data: { aksi: 'CHECKIN_GAGAL', entitas: 'booking', entitasId: b.kodeBooking, waktu: jamSekarang(), sesudah: { alasan: cek.kodeAlasan, pesan: cek.alasan } },
        });
      }
      throw new GalatBisnis(`CHECKIN_${cek.kodeAlasan}`, cek.alasan!, HttpStatus.UNPROCESSABLE_ENTITY, { checkInMulai: cek.checkInMulai });
    }

    let noSep: string | null = b.noSep;
    if (b.penjamin.jenis === 'BPJS' && !noSep) {
      try {
        noSep = (
          await this.vclaim.buatSep({
            noKartu: b.pasien.noBpjs!,
            noRujukan: b.noRujukan ?? b.noSuratKontrol,
            tanggal: b.tanggal,
            poli: b.sesiPraktik!.jadwal.poli.kodeBpjs ?? b.sesiPraktik!.jadwal.poli.kode,
            kodeBooking: b.kodeBooking,
          })
        ).noSep;
      } catch (e) {
        this.log.warn(`SEP ${b.kodeBooking} gagal dibuat: ${e instanceof Error ? e.message : e}`);
      }
    }
    const perubahan = await this.prisma.$transaction((tx) =>
      this.status.ubahDalamTx(tx, b, 'CHECK_IN', { ...pelaku, catatan: asal === 'KIOSK' ? 'Check-in di kiosk' : 'Check-in di loket' }, { noSep }),
    );
    await this.setelahBerubah(b.kodeBooking, perubahan);

    const sesi = b.sesiPraktik!;
    const diDepan = await hitungDiDepan(this.prisma, { ...b, status: 'CHECK_IN' });
    await this.kabariGiliranDekat(sesi.id);
    return {
      kodeBooking: b.kodeBooking,
      nama: b.pasien.nama,
      nomorAntrean: b.nomorAntrean,
      poli: sesi.jadwal.poli.nama,
      dokter: (sesi.dokterPengganti ?? sesi.jadwal.dokter).nama,
      ruang: ruangDari(sesi.jadwal.poli.lokasi),
      lantai: lantaiDari(sesi.jadwal.poli.lokasi),
      diDepan,
      estimasiJam: b.estimasiDilayani ? jamWib(b.estimasiDilayani) : null,
      noSep,
      perluVerifikasiLoket: b.pasien.statusVerifikasi !== 'TERVERIFIKASI',
    };
  }

  // ───────────────────────── Display TV ─────────────────────────

  async display(lantai: number) {
    const hariIni = hariIniRs();
    const sesi = await this.prisma.sesiPraktik.findMany({
      where: { tanggal: hariIni, status: { in: ['BUKA', 'PENUH'] } },
      include: {
        jadwal: { include: { poli: true, dokter: true } },
        dokterPengganti: true,
        booking: {
          where: { status: { in: ['CHECK_IN', 'DIPANGGIL', 'DILAYANI'] } },
          orderBy: [{ urutanPanggil: { sort: 'asc', nulls: 'last' } }, { urutan: 'asc' }],
        },
      },
      orderBy: { jamMulai: 'asc' },
    });
    const diLantai = sesi.filter((s) => lantaiDari(s.jadwal.poli.lokasi) === lantai);
    const baris = diLantai
      .filter((s) => s.nomorDipanggil || s.booking.length)
      .map((s) => {
        const dipanggil = s.booking.filter((b) => b.status === 'DIPANGGIL').sort((a, b) => (b.dipanggilPada?.getTime() ?? 0) - (a.dipanggilPada?.getTime() ?? 0))[0];
        return {
          sesiId: s.id,
          // Sesi eksekutif/Sunday Clinic bisa berjalan bersamaan dengan reguler di ruang yang sama.
          poli: s.jadwal.poli.nama + (s.jadwal.jenisKlinik === 'EKSEKUTIF' ? ' (Eksekutif)' : s.jadwal.jenisKlinik === 'SUNDAY' ? ' (Sunday Clinic)' : ''),
          poliKode: s.jadwal.poli.kode,
          ruang: ruangDari(s.jadwal.poli.lokasi),
          dokter: (s.dokterPengganti ?? s.jadwal.dokter).nama,
          sedangDipanggil: s.nomorDipanggil ? formatNomorAntrean(s.jadwal.kodeAntrean, s.nomorDipanggil) : null,
          dipanggilPada: dipanggil?.dipanggilPada ?? null,
          berikutnya: s.booking.find((b) => b.status === 'CHECK_IN')?.nomorAntrean ?? null,
        };
      });
    const terakhir = [...baris].filter((b) => b.dipanggilPada).sort((a, b) => b.dipanggilPada!.getTime() - a.dipanggilPada!.getTime())[0] ?? null;
    return { lantai, waktu: jamSekarang(), terakhir, baris };
  }

  // ───────────────────────── Bantuan ─────────────────────────

  private async ambil(kode: string): Promise<BookingLengkap> {
    const b = await this.prisma.booking.findUnique({ where: { kodeBooking: kode.trim().toUpperCase() }, include: INCLUDE_BOOKING });
    if (!b) throw new GalatBisnis('KODE_TIDAK_DIKENAL', 'Kode booking tidak dikenal. Periksa kembali kode di karcis Anda.', HttpStatus.NOT_FOUND);
    if (!b.sesiPraktik) {
      const unit = await this.prisma.slotPenunjang.findUnique({ where: { id: b.slotPenunjangId ?? '' }, include: { unit: true } });
      throw new GalatBisnis(
        'BUKAN_BOOKING_POLI',
        unit
          ? `Kiosk ini untuk poliklinik. Untuk ${unit.unit.nama}, langsung datang ke ${unit.unit.lokasi ?? unit.unit.nama}; petugas di sana mencatat kedatangan Anda.`
          : 'Kiosk ini untuk pendaftaran poliklinik.',
        HttpStatus.UNPROCESSABLE_ENTITY,
      );
    }
    return b;
  }

  /** Kirim task ID BPJS, notifikasi pasien, dan sinyal realtime setelah status berubah. */
  async setelahBerubah(kode: string, perubahan: PerubahanStatus | null, ekstra: { panggil?: boolean } = {}) {
    const b = await this.prisma.booking.findUniqueOrThrow({ where: { kodeBooking: kode }, include: INCLUDE_BOOKING });
    if (perubahan) await this.status.kirimTaskBpjs(perubahan, b.penjamin.jenis === 'BPJS');
    const sesi = b.sesiPraktik!;
    const poli = sesi.jadwal.poli;
    if (ekstra.panggil) {
      await this.notifikasi.kirim({
        kode: 'DIPANGGIL',
        akunId: b.akunId,
        bookingId: b.id,
        variabel: { nomor_antrean: b.nomorAntrean, lokasi: poli.lokasi ?? poli.nama },
      });
    }
    this.realtime.siarkan(
      [`poli:${poli.kode}`, `display:lantai-${lantaiDari(poli.lokasi)}`, `booking:${b.kodeBooking}`, 'admin'],
      'antrean',
      {
        sesiId: sesi.id,
        poliKode: poli.kode,
        kodeBooking: b.kodeBooking,
        status: b.status,
        panggil: ekstra.panggil
          ? { nomor: b.nomorAntrean, poli: poli.nama, ruang: ruangDari(poli.lokasi), dokter: (sesi.dokterPengganti ?? sesi.jadwal.dokter).nama }
          : null,
      },
    );
  }

  /** Pasien yang tinggal 3 nomor lagi (3 pasien check-in di depannya) dikabari "giliran sebentar lagi", sekali saja. */
  private async kabariGiliranDekat(sesiId: string) {
    const antre = await this.prisma.booking.findMany({
      where: { sesiPraktikId: sesiId, status: 'CHECK_IN' },
      orderBy: [{ urutanPanggil: { sort: 'asc', nulls: 'last' } }, { urutan: 'asc' }],
      take: 4,
      include: { sesiPraktik: { include: { jadwal: { include: { poli: true } } } } },
    });
    const target = antre[3];
    if (!target) return;
    const sudah = await this.prisma.notifikasi.count({ where: { bookingId: target.id, templateKode: 'GILIRAN_DEKAT' } });
    if (sudah) return;
    const poli = target.sesiPraktik!.jadwal.poli;
    const pasien = await this.prisma.pasien.findUniqueOrThrow({ where: { id: target.pasienId } });
    await this.notifikasi.kirim({
      kode: 'GILIRAN_DEKAT',
      akunId: target.akunId,
      bookingId: target.id,
      variabel: { nama: pasien.nama, nomor_antrean: target.nomorAntrean, layanan: `Poli ${poli.nama}`, lokasi: ruangDari(poli.lokasi) },
    });
  }
}
