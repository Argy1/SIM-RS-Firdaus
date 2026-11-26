import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { formatTanggalPanjang } from '@firdaus/shared';
import { type Prisma } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { PengaturanService } from '../common/pengaturan.service';
import { formatTanggal, hariIniRs, sekarang, tambahHari, waktuRs } from '../common/waktu';
import { type KodeTemplate, NotifikasiService } from '../notifikasi/notifikasi.service';
import { PencatatTugas } from '../integrasi/tugas.service';

/** Jenis pesan terjadwal (docs/02 · Notifikasi; usulan T6). */
export const JENIS_PENGINGAT = ['PENGINGAT_H1', 'PENGINGAT_H0', 'PERSIAPAN_PUASA', 'BATAS_BAYAR', 'KONFIRMASI_HD'] as const satisfies readonly KodeTemplate[];
export type JenisPengingat = (typeof JENIS_PENGINGAT)[number];
/** Ikut tampil di tab Terkirim/Gagal walau dikirim oleh tugas lain (tagihan kedaluwarsa). */
export const KODE_HALAMAN_PENGINGAT: KodeTemplate[] = [...JENIS_PENGINGAT, 'BAYAR_KEDALUWARSA'];

export const LABEL_PENGINGAT: Record<string, string> = {
  PENGINGAT_H1: 'Pengingat H-1',
  PENGINGAT_H0: 'Pengingat 2 jam',
  PERSIAPAN_PUASA: 'Persiapan puasa',
  BATAS_BAYAR: 'Batas bayar MCU',
  BAYAR_KEDALUWARSA: 'Pembayaran kedaluwarsa',
  KONFIRMASI_HD: 'Konfirmasi hadir HD',
};

/** Pesan yang lewat jatuh temponya lebih dari ini tidak dikirim lagi (mis. server baru menyala). */
const TENGGANG_MS = 30 * 60_000;

const INCLUDE = {
  pasien: true,
  sesiPraktik: { include: { jadwal: { include: { poli: true, dokter: true } }, dokterPengganti: true } },
  slotPenunjang: { include: { unit: true } },
  item: { include: { layanan: true } },
  paketMcu: true,
  pembayaran: true,
} satisfies Prisma.BookingInclude;
type BookingRencana = Prisma.BookingGetPayload<{ include: typeof INCLUDE }>;

export type Rencana = {
  kunci: string;
  kode: JenisPengingat;
  label: string;
  jadwal: Date;
  bookingId: string;
  kodeBooking: string;
  akunId: string | null;
  noHp: string | null;
  nama: string;
  layanan: string;
  keterangan: string;
  status: string;
  variabel: Record<string, string | number | null>;
};

const jamWib = (d: Date) =>
  new Intl.DateTimeFormat('id-ID', { timeZone: 'Asia/Jakarta', hour: '2-digit', minute: '2-digit', hour12: false }).format(d).replace(':', '.');
const rupiah = (n: number) => `Rp${n.toLocaleString('id-ID')}`;
const jamKe = (jam: number) => `${String(jam).padStart(2, '0')}:00`;

/**
 * Pengingat terjadwal. Tidak ada antrean pesan tersimpan: rencana dihitung dari booking
 * setiap kali, sehingga booking yang batal atau sudah check-in otomatis terlewati, dan
 * satu booking hanya mendapat satu pesan per jenis (dicek dari tabel notifikasi).
 */
@Injectable()
export class PengingatService {
  private readonly log = new Logger('Pengingat');
  private berjalan = false;

  constructor(
    private readonly prisma: PrismaService,
    private readonly pengaturan: PengaturanService,
    private readonly notifikasi: NotifikasiService,
    private readonly tugas: PencatatTugas,
  ) {}

  @Cron('0 * * * * *')
  async jadwalkan() {
    if (this.berjalan) return;
    this.berjalan = true;
    try {
      await this.tugas.jalankan('pengingat', async () => {
        const kini = sekarang();
        const jatuhTempo = await this.rencana(new Date(kini.getTime() - TENGGANG_MS), kini);
        for (const r of jatuhTempo) await this.kirim(r);
        return [`${jatuhTempo.length} pesan dikirim`, jatuhTempo.length > 0];
      });
    } finally {
      this.berjalan = false;
    }
  }

  /** Rencana pesan yang jatuh tempo di antara `dari` dan `sampai` dan belum pernah dikirim. */
  async rencana(dari: Date, sampai: Date): Promise<Rencana[]> {
    const [jamH1, tenangMulai, tenangSelesai, bukaMenit] = await Promise.all([
      this.pengaturan.ambil('pengingat.jam_h1'),
      this.pengaturan.ambil('pengingat.jam_tenang_mulai'),
      this.pengaturan.ambil('pengingat.jam_tenang_selesai'),
      this.pengaturan.ambil('checkin.buka_menit_sebelum'),
    ]);
    // Booking yang mungkin punya pesan di jendela ini: kunjungan sampai 2 hari setelah `sampai`.
    const awal = tambahHari(hariIniRs(dari), -1);
    const akhir = tambahHari(hariIniRs(sampai), 2);
    const booking = await this.prisma.booking.findMany({
      where: { tanggal: { gte: awal, lte: akhir }, status: { in: ['TERJADWAL', 'MENUNGGU_BAYAR'] } },
      include: INCLUDE,
    });
    if (!booking.length) return [];
    const sudah = await this.prisma.notifikasi.findMany({
      where: { bookingId: { in: booking.map((b) => b.id) }, templateKode: { in: [...JENIS_PENGINGAT] } },
      select: { bookingId: true, templateKode: true },
    });
    const terkirim = new Set(sudah.map((n) => `${n.bookingId}:${n.templateKode}`));

    const hasil: Rencana[] = [];
    const tambah = (b: BookingRencana, kode: JenisPengingat, jadwal: Date, variabel: Record<string, string | number | null>, keterangan: string) => {
      const kunci = `${b.id}:${kode}`;
      if (terkirim.has(kunci) || jadwal < dari || jadwal > sampai) return;
      hasil.push({
        kunci,
        kode,
        label: LABEL_PENGINGAT[kode],
        jadwal,
        bookingId: b.id,
        kodeBooking: b.kodeBooking,
        akunId: b.akunId,
        noHp: b.pasien.noHp,
        nama: b.pasien.nama,
        layanan: String(variabel.layanan ?? ''),
        keterangan,
        status: b.status,
        variabel,
      });
    };
    /** Geser pesan yang jatuh di jam tenang ke pagi berikutnya. */
    const luarJamTenang = (t: Date) => {
      const jam = Number(jamWib(t).slice(0, 2));
      if (jam >= tenangMulai) return waktuRs(tambahHari(hariIniRs(t), 1), jamKe(tenangSelesai));
      if (jam < tenangSelesai) return waktuRs(hariIniRs(t), jamKe(tenangSelesai));
      return t;
    };

    for (const b of booking) {
      // Tanpa akun dan tanpa nomor HP, pesan tidak punya tujuan.
      if (!b.akunId && !b.pasien.noHp) continue;
      const d = this.detail(b);
      const kemarin = tambahHari(b.tanggal, -1);
      const dasar = {
        nama: b.pasien.nama,
        tanggal: formatTanggalPanjang(formatTanggal(b.tanggal)),
        layanan: d.layanan,
        dokter: d.dokter,
        kode_booking: b.kodeBooking,
        nomor_antrean: b.nomorAntrean,
        estimasi: jamWib(d.acuan),
        jam: d.jam,
        jam_checkin: jamWib(new Date(d.acuan.getTime() - bukaMenit * 60_000)),
        persiapan: d.persiapan,
      };

      if (b.status === 'MENUNGGU_BAYAR') {
        const bayar = b.pembayaran;
        if (bayar?.status === 'MENUNGGU') {
          tambah(
            b,
            'BATAS_BAYAR',
            new Date(bayar.kedaluwarsaPada.getTime() - 10 * 60_000),
            { ...dasar, jumlah: rupiah(bayar.jumlah), batas_bayar: jamWib(bayar.kedaluwarsaPada) },
            `${rupiah(bayar.jumlah)} · batal otomatis pukul ${jamWib(bayar.kedaluwarsaPada)}`,
          );
        }
        continue;
      }

      if (b.jenis === 'HD') {
        if (!b.dikonfirmasiPada) {
          tambah(b, 'KONFIRMASI_HD', waktuRs(kemarin, jamKe(jamH1)), { ...dasar, shift: `sesi ${d.jam}` }, `${d.lokasi} · minta konfirmasi hadir`);
        }
      } else {
        tambah(b, 'PENGINGAT_H1', waktuRs(kemarin, jamKe(jamH1)), dasar, d.keterangan);
      }
      if (d.puasaJam > 0) {
        const mulaiPuasa = new Date(d.acuan.getTime() - d.puasaJam * 3_600_000);
        tambah(
          b,
          'PERSIAPAN_PUASA',
          waktuRs(kemarin, '18:00'),
          { ...dasar, mulai_puasa: jamWib(mulaiPuasa) },
          `Puasa mulai ${jamWib(mulaiPuasa)} · ${d.layanan}`,
        );
      }
      tambah(b, 'PENGINGAT_H0', luarJamTenang(new Date(d.acuan.getTime() - 2 * 3_600_000)), dasar, `${d.keterangan} · check-in mulai ${dasar.jam_checkin}`);
    }
    return hasil.sort((a, b) => a.jadwal.getTime() - b.jadwal.getTime() || a.nama.localeCompare(b.nama));
  }

  async kirim(r: Rencana) {
    await this.notifikasi.kirim({ kode: r.kode, akunId: r.akunId, noHp: r.akunId ? null : r.noHp, bookingId: r.bookingId, variabel: r.variabel });
  }

  private detail(b: BookingRencana) {
    if (b.jenis === 'POLI' && b.sesiPraktik) {
      const s = b.sesiPraktik;
      const dokter = s.dokterPengganti ?? s.jadwal.dokter;
      const acuan = b.estimasiDilayani ?? waktuRs(b.tanggal, s.jamMulai);
      return {
        layanan: `Poli ${s.jadwal.poli.nama}`,
        dokter: dokter.nama,
        acuan,
        jam: jamWib(acuan),
        lokasi: s.jadwal.poli.lokasi ?? '',
        keterangan: `${dokter.nama} · nomor ${b.nomorAntrean ?? '-'}`,
        persiapan: '',
        puasaJam: 0,
      };
    }
    const slot = b.slotPenunjang;
    const unit = slot?.unit;
    const acuan = slot ? waktuRs(b.tanggal, slot.jamMulai) : waktuRs(b.tanggal, '07:00');
    const puasaJam = Math.max(0, ...b.item.map((i) => (i.layanan.butuhPuasa ? (i.layanan.lamaPuasaJam ?? 8) : 0)), /puasa/i.test(b.paketMcu?.persiapan ?? '') ? 10 : 0);
    const layanan = b.paketMcu?.nama ?? (b.item.map((i) => i.layanan.nama).join(', ') || unit?.nama || b.jenis);
    return {
      layanan,
      dokter: unit?.nama ?? '',
      acuan,
      jam: slot ? slot.jamMulai.replace(':', '.') : '07.00',
      lokasi: unit?.lokasi ?? '',
      keterangan: `${unit?.nama ?? b.jenis}${puasaJam ? ` · puasa ${puasaJam} jam` : ''}`,
      persiapan: puasaJam ? `Puasa ${puasaJam} jam sebelum pemeriksaan, boleh minum air putih.` : (b.paketMcu?.persiapan ?? b.item.map((i) => i.layanan.persiapan).find(Boolean) ?? ''),
      puasaJam,
    };
  }
}
