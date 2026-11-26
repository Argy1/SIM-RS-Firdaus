import { Injectable } from '@nestjs/common';
import { type Prisma } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { formatTanggal, hariIniRs, sekarang, tambahHari, waktuRs } from '../common/waktu';

export type Periode = 'hari' | '7' | '30';

/** Target proyek (docs/01-ringkasan-proyek.md). */
export const TARGET = { onlinePersen: 50, tungguDasarMenit: 30, tungguTurunPersen: 40, tidakHadirPersen: 10, taskBpjsPersen: 95 };

const STATUS_HADIR = ['CHECK_IN', 'DIPANGGIL', 'DILAYANI', 'SELESAI'] as const;
const SUMBER_ONLINE = ['APP', 'WEB', 'MOBILE_JKN'];
const LABEL_SUMBER: Record<string, string> = { LOKET: 'Loket admisi', APP: 'Aplikasi Android', WEB: 'Web pasien', MOBILE_JKN: 'Mobile JKN', KIOSK: 'Kiosk' };
const LABEL_PENJAMIN: Record<string, string> = { BPJS: 'BPJS Kesehatan', UMUM: 'Umum', ASURANSI: 'Asuransi', PERUSAHAAN: 'Perusahaan' };
const NAMA_HARI_PENDEK = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
const BIN_TUNGGU = [
  { label: '0–5', sampai: 5 },
  { label: '5–10', sampai: 10 },
  { label: '10–15', sampai: 15 },
  { label: '15–20', sampai: 20 },
  { label: '20–30', sampai: 30 },
  { label: '> 30', sampai: Infinity },
];

const INCLUDE = {
  penjamin: true,
  sesiPraktik: { include: { jadwal: { include: { poli: true, dokter: true } }, dokterPengganti: true } },
  survei: true,
  antreanLoket: true,
} satisfies Prisma.BookingInclude;
type BookingLaporan = Prisma.BookingGetPayload<{ include: typeof INCLUDE }>;

const menit = (a: Date, b: Date) => Math.max(0, (b.getTime() - a.getTime()) / 60_000);
const persen = (a: number, b: number) => (b ? Math.round((a / b) * 1000) / 10 : 0);
const rata = (x: number[]) => (x.length ? Math.round((x.reduce((s, n) => s + n, 0) / x.length) * 10) / 10 : 0);
const jamWib = (d: Date) => Number(new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Jakarta', hour: '2-digit', hour12: false }).format(d));
const tanggalTeks = (t: Date) => new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(t);

/**
 * Laporan manajemen untuk kunjungan poli. Definisi:
 * - kunjungan = booking poli yang hadir (check-in sampai selesai);
 * - daftar online = sumber aplikasi, web, atau Mobile JKN, dari semua pendaftaran yang tidak dibatalkan;
 * - tunggu di admisi = antre di loket sampai dipanggil; pasien online langsung check-in di kiosk (0 menit);
 * - tunggu di poli = check-in sampai dipanggil;
 * - task ID BPJS terkirim = panggilan pertama yang berhasil ditambah yang berhasil lewat kirim ulang.
 */
@Injectable()
export class LaporanService {
  constructor(private readonly prisma: PrismaService) {}

  rentang(periode: Periode) {
    const hariIni = hariIniRs();
    if (periode === 'hari') return { dari: hariIni, sampai: hariIni };
    const n = Number(periode);
    return { dari: tambahHari(hariIni, -n), sampai: tambahHari(hariIni, -1) };
  }

  private async ambil(periode: Periode) {
    const { dari, sampai } = this.rentang(periode);
    const booking = await this.prisma.booking.findMany({
      where: { jenis: 'POLI', tanggal: { gte: dari, lte: sampai }, status: { notIn: ['DIBATALKAN', 'KEDALUWARSA', 'MENUNGGU_BAYAR'] } },
      include: INCLUDE,
      orderBy: [{ tanggal: 'asc' }, { checkInPada: 'asc' }],
    });
    return { dari, sampai, booking };
  }

  private tungguAdmisi(b: BookingLaporan): number | null {
    if (!(STATUS_HADIR as readonly string[]).includes(b.status)) return null;
    if (SUMBER_ONLINE.includes(b.sumber)) return 0;
    const l = b.antreanLoket[0];
    if (l?.dipanggilPada) return menit(l.dibuatPada, l.dipanggilPada);
    return null;
  }

  async laporan(periode: Periode) {
    const { dari, sampai, booking } = await this.ambil(periode);
    const hadir = booking.filter((b) => (STATUS_HADIR as readonly string[]).includes(b.status));
    const tidakHadir = booking.filter((b) => b.status === 'TIDAK_HADIR');
    const online = booking.filter((b) => SUMBER_ONLINE.includes(b.sumber));
    const admisi = hadir.map((b) => this.tungguAdmisi(b)).filter((x): x is number => x !== null);
    // Tanpa satu pun data antrean loket, rata-rata hanya berisi pasien online (0 menit): tampilkan kosong.
    const adaDataLoket = hadir.some((b) => !SUMBER_ONLINE.includes(b.sumber) && this.tungguAdmisi(b) !== null);
    const tungguAdmisi = adaDataLoket ? rata(admisi) : null;

    // Task ID BPJS (panggilan pertama di periode ini).
    const awal = waktuRs(dari, '00:00');
    const akhir = waktuRs(tambahHari(sampai, 1), '00:00');
    const [taskTotal, taskGagal, taskPulih] = await Promise.all([
      this.prisma.logIntegrasi.count({ where: { adapter: 'ANTREAN_BPJS', percobaanKe: 1, operasi: { not: 'uji koneksi' }, waktu: { gte: awal, lt: akhir } } }),
      this.prisma.logIntegrasi.count({ where: { adapter: 'ANTREAN_BPJS', percobaanKe: 1, operasi: { not: 'uji koneksi' }, status: 'GAGAL', waktu: { gte: awal, lt: akhir } } }),
      this.prisma.kirimUlang.count({ where: { adapter: 'ANTREAN_BPJS', status: 'TERKIRIM', dibuatPada: { gte: awal, lt: akhir } } }),
    ]);
    const taskPersen = taskTotal ? persen(taskTotal - taskGagal + taskPulih, taskTotal) : 100;

    const kpi = {
      online: { nilai: persen(online.length, booking.length), target: TARGET.onlinePersen },
      tungguAdmisi: {
        nilai: tungguAdmisi,
        dasar: TARGET.tungguDasarMenit,
        turunPersen: tungguAdmisi === null ? null : Math.round((1 - tungguAdmisi / TARGET.tungguDasarMenit) * 100),
        target: TARGET.tungguTurunPersen,
      },
      tidakHadir: { nilai: persen(tidakHadir.length, hadir.length + tidakHadir.length), target: TARGET.tidakHadirPersen },
      taskBpjs: { nilai: taskPersen, target: TARGET.taskBpjsPersen },
    };

    // Kunjungan per hari (7/30) atau per jam check-in (hari ini).
    let deret: { label: string; tanggal: string | null; n: number; tutup: boolean }[];
    if (periode === 'hari') {
      deret = Array.from({ length: 9 }, (_, i) => i + 7).map((jam) => ({
        label: String(jam).padStart(2, '0'),
        tanggal: null,
        n: hadir.filter((b) => b.checkInPada && jamWib(b.checkInPada) === jam).length,
        tutup: false,
      }));
    } else {
      deret = [];
      for (let t = dari; t <= sampai; t = tambahHari(t, 1)) {
        const kunci = formatTanggal(t);
        const n = hadir.filter((b) => formatTanggal(b.tanggal) === kunci).length;
        deret.push({ label: NAMA_HARI_PENDEK[t.getUTCDay()], tanggal: kunci, n, tutup: t.getUTCDay() === 0 && n === 0 });
      }
    }

    const hitung = <T extends string>(daftar: BookingLaporan[], kunci: (b: BookingLaporan) => T) => {
      const peta = new Map<T, number>();
      for (const b of daftar) peta.set(kunci(b), (peta.get(kunci(b)) ?? 0) + 1);
      return [...peta.entries()].sort((a, b) => b[1] - a[1]);
    };
    const poli = hitung(hadir, (b) => b.sesiPraktik?.jadwal.poli.nama ?? 'Tanpa poli');
    const perPoli = poli.slice(0, 8).map(([nama, n]) => ({ nama, n }));
    if (poli.length > 8) perPoli.push({ nama: `${poli.length - 8} poli lainnya`, n: poli.slice(8).reduce((s, [, n]) => s + n, 0) });

    const survei = hadir.map((b) => b.survei).filter((s): s is NonNullable<typeof s> => Boolean(s));
    const kutipan = survei
      .filter((s) => s.komentar && s.nilai >= 4)
      .sort((a, b) => b.dibuatPada.getTime() - a.dibuatPada.getTime())[0];
    const kutipanBooking = kutipan ? hadir.find((b) => b.survei?.id === kutipan.id) : null;

    const dokter = new Map<string, BookingLaporan[]>();
    for (const b of booking) {
      const s = b.sesiPraktik;
      if (!s) continue;
      const d = s.dokterPengganti ?? s.jadwal.dokter;
      dokter.set(d.id, [...(dokter.get(d.id) ?? []), b]);
    }
    const perDokter = [...dokter.values()]
      .map((daftar) => {
        const s = daftar[0].sesiPraktik!;
        const d = s.dokterPengganti ?? s.jadwal.dokter;
        const h = daftar.filter((b) => (STATUS_HADIR as readonly string[]).includes(b.status));
        const th = daftar.filter((b) => b.status === 'TIDAK_HADIR').length;
        const nilai = h.map((b) => b.survei?.nilai).filter((n): n is number => typeof n === 'number');
        return {
          nama: d.nama,
          poli: s.jadwal.poli.nama,
          kunjungan: h.length,
          onlinePersen: persen(daftar.filter((b) => SUMBER_ONLINE.includes(b.sumber)).length, daftar.length),
          tungguPoliMenit: Math.round(rata(h.filter((b) => b.checkInPada && b.dipanggilPada).map((b) => menit(b.checkInPada!, b.dipanggilPada!)))),
          tidakHadirPersen: persen(th, h.length + th),
          kepuasan: nilai.length ? rata(nilai) : null,
        };
      })
      .filter((d) => d.kunjungan > 0)
      .sort((a, b) => b.kunjungan - a.kunjungan)
      .slice(0, 12);

    return {
      periode,
      rentang: {
        dari: formatTanggal(dari),
        sampai: formatTanggal(sampai),
        teks: periode === 'hari' ? `${tanggalTeks(dari)} · sampai pukul ${new Intl.DateTimeFormat('id-ID', { timeZone: 'Asia/Jakarta', hour: '2-digit', minute: '2-digit' }).format(sekarang()).replace(':', '.')}` : `${tanggalTeks(dari)} – ${tanggalTeks(sampai)}`,
      },
      total: { kunjungan: hadir.length, pendaftaran: booking.length, tidakHadir: tidakHadir.length },
      kpi,
      deret,
      perPoli,
      penjamin: hitung(hadir, (b) => b.penjamin.jenis).map(([k, n]) => ({ nama: LABEL_PENJAMIN[k] ?? k, n })),
      sumber: hitung(booking, (b) => b.sumber).map(([k, n]) => ({ nama: LABEL_SUMBER[k] ?? k, n, online: SUMBER_ONLINE.includes(k) })),
      tungguAdmisi: adaDataLoket
        ? BIN_TUNGGU.map((bin, i) => ({
            label: bin.label,
            n: admisi.filter((m) => m >= (i ? BIN_TUNGGU[i - 1].sampai : 0) && m < bin.sampai).length,
          }))
        : [],
      survei: {
        n: survei.length,
        rata: rata(survei.map((s) => s.nilai)),
        bintang: [5, 4, 3, 2, 1].map((nilai) => ({ nilai, n: survei.filter((s) => s.nilai === nilai).length })),
        kutipan: kutipan
          ? { teks: kutipan.komentar, nilai: kutipan.nilai, poli: kutipanBooking?.sesiPraktik?.jadwal.poli.nama ?? null }
          : null,
      },
      perDokter,
    };
  }

  /** CSV satu baris per kunjungan poli (termasuk tidak hadir), untuk diolah di Excel. */
  async csv(periode: Periode) {
    const { booking } = await this.ambil(periode);
    const jam = (d: Date | null) =>
      d ? new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Jakarta', hour: '2-digit', minute: '2-digit', hour12: false }).format(d) : '';
    const sel = (v: string | number | null | undefined) => {
      const s = v === null || v === undefined ? '' : String(v);
      return /[",\n;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };
    const baris = [
      ['tanggal', 'kode_booking', 'poli', 'dokter', 'penjamin', 'sumber', 'status', 'check_in', 'dipanggil', 'selesai', 'tunggu_admisi_menit', 'tunggu_poli_menit', 'nilai_survei'].join(','),
    ];
    for (const b of booking) {
      const s = b.sesiPraktik;
      const admisi = this.tungguAdmisi(b);
      baris.push(
        [
          formatTanggal(b.tanggal),
          b.kodeBooking,
          s?.jadwal.poli.nama,
          (s?.dokterPengganti ?? s?.jadwal.dokter)?.nama,
          LABEL_PENJAMIN[b.penjamin.jenis] ?? b.penjamin.jenis,
          LABEL_SUMBER[b.sumber] ?? b.sumber,
          b.status,
          jam(b.checkInPada),
          jam(b.dipanggilPada),
          jam(b.selesaiPada),
          admisi === null ? '' : Math.round(admisi),
          b.checkInPada && b.dipanggilPada ? Math.round(menit(b.checkInPada, b.dipanggilPada)) : '',
          b.survei?.nilai,
        ]
          .map(sel)
          .join(','),
      );
    }
    return '﻿' + baris.join('\r\n');
  }
}
