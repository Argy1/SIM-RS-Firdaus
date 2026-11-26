import { Injectable } from '@nestjs/common';
import { LABEL_STATUS_BOOKING, TASK_ID_PER_STATUS, type StatusBooking } from '@firdaus/shared';
import { type Prisma } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { tidakDitemukan, dilarang } from '../common/galat';
import { formatTanggal, hariIniRs, sekarang, tambahHari, tanggal as keTanggal } from '../common/waktu';
import type { PenggunaPetugas } from '../auth/dekorator';

export const KELOMPOK_STATUS: Record<string, StatusBooking[]> = {
  TERJADWAL: ['TERJADWAL'],
  CHECK_IN: ['CHECK_IN'],
  DIPANGGIL: ['DIPANGGIL', 'DILAYANI'],
  SELESAI: ['SELESAI'],
  MENUNGGU_BAYAR: ['MENUNGGU_BAYAR'],
  BATAL: ['DIBATALKAN', 'KEDALUWARSA'],
  TIDAK_HADIR: ['TIDAK_HADIR'],
};

export type FilterBooking = {
  periode: 'hari' | 'besok' | '7' | 'tanggal';
  tanggal?: string;
  jenis?: 'POLI' | 'LAB' | 'RADIOLOGI' | 'HD' | 'MCU' | 'REHAB';
  status?: keyof typeof KELOMPOK_STATUS;
  sumber?: 'APP' | 'WEB' | 'LOKET' | 'KIOSK' | 'MOBILE_JKN';
  q?: string;
  halaman: number;
};

const PER_HALAMAN = 50;
const LABEL_SUMBER: Record<string, string> = { APP: 'Aplikasi', WEB: 'Web', LOKET: 'Loket', KIOSK: 'Kiosk', MOBILE_JKN: 'Mobile JKN' };
const LABEL_TEMPLATE: Record<string, string> = {
  BOOKING_BERHASIL: 'Booking berhasil',
  BOOKING_PENUNJANG: 'Booking berhasil',
  MENUNGGU_BAYAR: 'Tagihan pembayaran',
  PEMBAYARAN_BERHASIL: 'Pembayaran diterima',
  BATAS_BAYAR: 'Batas bayar',
  BAYAR_KEDALUWARSA: 'Pembayaran kedaluwarsa',
  PENGINGAT_H1: 'Pengingat H-1',
  PENGINGAT_H0: 'Pengingat 2 jam',
  PERSIAPAN_PUASA: 'Persiapan puasa',
  KONFIRMASI_HD: 'Konfirmasi hadir HD',
  GILIRAN_DEKAT: 'Giliran dekat',
  DIPANGGIL: 'Giliran Anda',
  DOKTER_CUTI: 'Dokter cuti',
  BOOKING_BATAL: 'Booking dibatalkan',
  HASIL_TERBIT: 'Hasil terbit',
  JADWAL_DIUBAH: 'Jadwal diubah',
};
const LABEL_TASK: Record<number, string> = { 3: 'Task 3 · mulai tunggu poli', 4: 'Task 4 · mulai dilayani', 5: 'Task 5 · selesai dilayani', 99: 'Task 99 · batal' };

const jamWib = (d: Date) =>
  new Intl.DateTimeFormat('id-ID', { timeZone: 'Asia/Jakarta', hour: '2-digit', minute: '2-digit', hour12: false }).format(d).replace(':', '.');
const samarkan = (nik: string | null) => (nik ? `${nik.slice(0, 4)}…${nik.slice(-4)}` : null);
const samarkanHp = (hp: string | null) => (hp ? `${hp.slice(0, 4)} •••• ${hp.slice(-4)}` : null);

const INCLUDE_DAFTAR = {
  pasien: true,
  penjamin: true,
  sesiPraktik: { include: { jadwal: { include: { poli: true, dokter: true } }, dokterPengganti: true } },
  slotPenunjang: { include: { unit: true } },
  item: { include: { layanan: true } },
  paketMcu: true,
} satisfies Prisma.BookingInclude;
type BookingDaftar = Prisma.BookingGetPayload<{ include: typeof INCLUDE_DAFTAR }>;

/** Halaman Booking petugas (A3 daftar + A4 detail). */
@Injectable()
export class BookingPetugasService {
  constructor(private readonly prisma: PrismaService) {}

  rentang(f: FilterBooking) {
    const hariIni = hariIniRs();
    if (f.periode === 'besok') return { dari: tambahHari(hariIni, 1), sampai: tambahHari(hariIni, 1) };
    if (f.periode === '7') return { dari: hariIni, sampai: tambahHari(hariIni, 6) };
    if (f.periode === 'tanggal' && f.tanggal) return { dari: keTanggal(f.tanggal), sampai: keTanggal(f.tanggal) };
    return { dari: hariIni, sampai: hariIni };
  }

  /** Batas data per peran: perawat → poli miliknya, petugas/dokter penunjang → unitnya. */
  private cakupan(p: PenggunaPetugas): Prisma.BookingWhereInput {
    if (p.peran === 'PERAWAT_POLI') return p.poliId ? { sesiPraktik: { jadwal: { poliId: p.poliId } } } : { id: 'tidak-ada' };
    if (p.peran === 'PETUGAS_PENUNJANG' || p.peran === 'DOKTER_PENUNJANG') return p.unitId ? { slotPenunjang: { unitId: p.unitId } } : { id: 'tidak-ada' };
    return {};
  }

  private where(f: FilterBooking, p: PenggunaPetugas, denganStatus = true): Prisma.BookingWhereInput {
    const { dari, sampai } = this.rentang(f);
    const kata = f.q?.trim() ?? '';
    return {
      AND: [
        this.cakupan(p),
        { tanggal: { gte: dari, lte: sampai } },
        f.jenis ? { jenis: f.jenis } : {},
        f.sumber ? { sumber: f.sumber } : {},
        denganStatus && f.status ? { status: { in: KELOMPOK_STATUS[f.status] } } : {},
        kata.length >= 2
          ? {
              OR: [
                { kodeBooking: { contains: kata.toUpperCase() } },
                { nomorAntrean: kata.toUpperCase() },
                { pasien: { nama: { contains: kata, mode: 'insensitive' } } },
                { pasien: { noRm: kata } },
                { pasien: { nik: kata } },
              ],
            }
          : {},
      ],
    };
  }

  private layanan(b: BookingDaftar) {
    if (b.sesiPraktik) {
      const d = b.sesiPraktik.dokterPengganti ?? b.sesiPraktik.jadwal.dokter;
      return { nama: `Poli ${b.sesiPraktik.jadwal.poli.nama}`, sub: d.nama, poliKode: b.sesiPraktik.jadwal.poli.kode };
    }
    const unit = b.slotPenunjang?.unit;
    return { nama: b.paketMcu?.nama ?? unit?.nama ?? b.jenis, sub: b.paketMcu ? 'Paket MCU' : b.item.map((i) => i.layanan.nama).join(', ') || (unit?.lokasi ?? ''), poliKode: null };
  }

  private jam(b: BookingDaftar) {
    if (b.estimasiDilayani) return jamWib(b.estimasiDilayani);
    if (b.slotPenunjang) return b.slotPenunjang.jamMulai.replace(':', '.');
    return null;
  }

  private baris(b: BookingDaftar) {
    const l = this.layanan(b);
    return {
      kodeBooking: b.kodeBooking,
      jenis: b.jenis,
      tanggal: formatTanggal(b.tanggal),
      jam: this.jam(b),
      nomorAntrean: b.nomorAntrean,
      pasien: { nama: b.pasien.nama, noRm: b.pasien.noRm },
      layanan: l.nama,
      layananSub: l.sub,
      penjamin: { jenis: b.penjamin.jenis, nama: b.penjamin.nama },
      sumber: LABEL_SUMBER[b.sumber] ?? b.sumber,
      status: b.status,
      labelStatus: LABEL_STATUS_BOOKING[b.status],
      alasanBatal: b.alasanBatal,
    };
  }

  async daftar(f: FilterBooking, p: PenggunaPetugas) {
    const where = this.where(f, p);
    const [total, item, perStatus] = await Promise.all([
      this.prisma.booking.count({ where }),
      this.prisma.booking.findMany({
        where,
        include: INCLUDE_DAFTAR,
        orderBy: [{ tanggal: 'asc' }, { estimasiDilayani: { sort: 'asc', nulls: 'last' } }, { kodeBooking: 'asc' }],
        skip: (f.halaman - 1) * PER_HALAMAN,
        take: PER_HALAMAN,
      }),
      this.prisma.booking.groupBy({ by: ['status'], where: this.where(f, p, false), _count: true }),
    ]);
    const jumlah: Record<string, number> = { SEMUA: perStatus.reduce((a, s) => a + s._count, 0) };
    for (const [kelompok, daftar] of Object.entries(KELOMPOK_STATUS)) {
      jumlah[kelompok] = perStatus.filter((s) => daftar.includes(s.status)).reduce((a, s) => a + s._count, 0);
    }
    const { dari, sampai } = this.rentang(f);
    return {
      rentang: { dari: formatTanggal(dari), sampai: formatTanggal(sampai) },
      jumlah,
      total,
      halaman: f.halaman,
      totalHalaman: Math.max(1, Math.ceil(total / PER_HALAMAN)),
      item: item.map((b) => this.baris(b)),
    };
  }

  async csv(f: FilterBooking, p: PenggunaPetugas) {
    const item = await this.prisma.booking.findMany({
      where: this.where(f, p),
      include: INCLUDE_DAFTAR,
      orderBy: [{ tanggal: 'asc' }, { estimasiDilayani: { sort: 'asc', nulls: 'last' } }],
      take: 5000,
    });
    const sel = (v: string | number | null | undefined) => {
      const s = v === null || v === undefined ? '' : String(v);
      return /[",\n;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };
    const baris = [['tanggal', 'jam', 'kode_booking', 'nomor_antrean', 'pasien', 'no_rm', 'layanan', 'dokter_atau_unit', 'penjamin', 'sumber', 'status', 'alasan_batal'].join(',')];
    for (const b of item) {
      const r = this.baris(b);
      baris.push([r.tanggal, r.jam, r.kodeBooking, r.nomorAntrean, r.pasien.nama, r.pasien.noRm, r.layanan, r.layananSub, r.penjamin.nama, r.sumber, r.labelStatus, r.alasanBatal].map(sel).join(','));
    }
    return '﻿' + baris.join('\r\n');
  }

  async detail(kode: string, p: PenggunaPetugas) {
    const b = await this.prisma.booking.findFirst({
      where: { AND: [{ kodeBooking: kode.toUpperCase() }, this.cakupan(p)] },
      include: {
        ...INCLUDE_DAFTAR,
        pembayaran: true,
        akun: { include: { pasien: { where: { hubungan: 'DIRI_SENDIRI' }, include: { pasien: true }, take: 1 } } },
        riwayat: { orderBy: { waktu: 'asc' } },
        notifikasi: { orderBy: { dibuatPada: 'asc' } },
        dipindahDari: { select: { kodeBooking: true } },
        dipindahKe: { select: { kodeBooking: true, status: true } },
      },
    });
    if (!b) {
      const ada = await this.prisma.booking.count({ where: { kodeBooking: kode.toUpperCase() } });
      throw ada ? dilarang('Booking ini di luar poli atau unit Anda.') : tidakDitemukan('Booking');
    }
    const [log, ulang, petugas] = await Promise.all([
      this.prisma.logIntegrasi.findMany({ where: { bookingId: b.id, adapter: 'ANTREAN_BPJS' }, orderBy: { waktu: 'asc' } }),
      this.prisma.kirimUlang.findMany({ where: { kodeBooking: b.kodeBooking, adapter: 'ANTREAN_BPJS' } }),
      this.prisma.petugas.findMany({ where: { id: { in: b.riwayat.map((r) => r.olehPetugasId).filter((x): x is string => Boolean(x)) } }, select: { id: true, nama: true } }),
    ]);
    await this.prisma.auditLog.create({ data: { petugasId: p.sub, aksi: 'LIHAT_BOOKING', entitas: 'booking', entitasId: b.kodeBooking, waktu: sekarang() } });

    const bpjs = b.jenis === 'POLI' && b.penjamin.jenis === 'BPJS';
    /** Status kiriman ke Antrean BPJS untuk satu operasi/task. */
    const kiriman = (operasi: string, taskId?: number) => {
      if (!bpjs) return null;
      const cocok = log.filter((l) => l.operasi === operasi && (taskId === undefined || (l.request as { taskId?: number } | null)?.taskId === taskId));
      const berhasil = cocok.find((l) => l.status === 'BERHASIL');
      if (berhasil) return { status: berhasil.percobaanKe > 1 ? 'TERKIRIM_ULANG' : 'TERKIRIM', waktu: berhasil.waktu, gagalDulu: cocok.some((l) => l.status === 'GAGAL') };
      if (cocok.length) {
        const antre = ulang.find((u) => u.operasi === operasi && ((u.payload as { taskId?: number } | null)?.taskId ?? undefined) === taskId);
        return { status: antre?.status === 'PERLU_TINDAKAN' ? 'PERLU_TINDAKAN' : 'ANTRE', waktu: cocok[cocok.length - 1].waktu, gagalDulu: true };
      }
      return { status: 'TIDAK_ADA', waktu: null, gagalDulu: false };
    };
    const namaPetugas = new Map(petugas.map((x) => [x.id, x.nama]));
    const jejak = b.riwayat.map((r) => ({
      waktu: r.waktu,
      status: r.ke,
      label: r.dari === null ? 'Dibuat' : LABEL_STATUS_BOOKING[r.ke],
      oleh: r.olehPetugasId ? (namaPetugas.get(r.olehPetugasId) ?? 'Petugas') : r.olehAkunId ? 'Pasien (akun)' : 'Sistem',
      catatan: r.catatan,
      task: r.dari === null ? (bpjs ? { label: 'Antrean BPJS', ...kiriman('antrean/add')! } : null) : r.taskIdBpjs && bpjs ? { label: LABEL_TASK[r.taskIdBpjs] ?? `Task ${r.taskIdBpjs}`, ...kiriman(r.taskIdBpjs === 99 ? 'antrean/batal' : 'antrean/updatewaktu', r.taskIdBpjs === 99 ? undefined : r.taskIdBpjs)! } : null,
    }));
    // Langkah berikutnya yang belum terjadi (poli aktif).
    const urutan: StatusBooking[] = ['CHECK_IN', 'DIPANGGIL', 'DILAYANI', 'SELESAI'];
    const sudah = new Set(b.riwayat.map((r) => r.ke));
    const nanti =
      b.jenis === 'POLI' && ['TERJADWAL', 'CHECK_IN', 'DIPANGGIL', 'DILAYANI'].includes(b.status)
        ? urutan.filter((s) => !sudah.has(s)).map((s) => ({ status: s, label: LABEL_STATUS_BOOKING[s], task: bpjs ? TASK_ID_PER_STATUS[s] ?? null : null }))
        : [];

    // Pesan ke pasien: WA & push digabung per jenis per menit.
    // Satu kiriman = WA + push dengan template sama dalam semenit; WA kedua berarti kiriman baru (mis. tagihan dikirim ulang).
    const pesan: { waktu: Date; kode: string; label: string; kanal: string[]; gagal: boolean }[] = [];
    for (const n of b.notifikasi) {
      const ada = [...pesan].reverse().find((x) => x.kode === (n.templateKode ?? ''));
      if (ada && !ada.kanal.includes(n.kanal) && n.dibuatPada.getTime() - ada.waktu.getTime() < 60_000) {
        ada.kanal.push(n.kanal);
        ada.gagal ||= n.status === 'GAGAL';
      } else pesan.push({ waktu: n.dibuatPada, kode: n.templateKode ?? '', label: LABEL_TEMPLATE[n.templateKode ?? ''] ?? n.judul, kanal: [n.kanal], gagal: n.status === 'GAGAL' });
    }

    const l = this.layanan(b);
    const admisi = p.peran === 'ADMISI' || p.peran === 'SUPERADMIN';
    const hariIni = formatTanggal(b.tanggal) === formatTanggal(hariIniRs());
    const tindakan: string[] = [];
    if (b.jenis === 'POLI' && b.status === 'TERJADWAL' && hariIni && (admisi || p.peran === 'PERAWAT_POLI')) tindakan.push('CHECK_IN');
    if (hariIni && ['TERJADWAL', 'CHECK_IN', 'DIPANGGIL', 'DILAYANI'].includes(b.status)) tindakan.push('PAPAN');
    if (!['DIBATALKAN', 'KEDALUWARSA'].includes(b.status)) tindakan.push('CETAK');
    if (admisi && b.status === 'MENUNGGU_BAYAR' && b.pembayaran?.status === 'MENUNGGU') tindakan.push('TAGIHAN');
    if (admisi && b.jenis === 'POLI' && b.status === 'DIBATALKAN' && /cuti/i.test(b.alasanBatal ?? '') && !b.dipindahKe) tindakan.push('PINDAH');
    if (admisi && ['TERJADWAL', 'MENUNGGU_BAYAR', 'CHECK_IN'].includes(b.status)) tindakan.push('BATAL');

    const pemilik = b.akun?.pasien[0]?.pasien.nama ?? null;
    return {
      ...this.baris(b),
      pasien: { nama: b.pasien.nama, noRm: b.pasien.noRm, nikSamaran: samarkan(b.pasien.nik), noHpSamaran: samarkanHp(b.pasien.noHp ?? b.akun?.noHp ?? null) },
      poliKode: l.poliKode,
      unitJenis: b.slotPenunjang?.unit.jenis ?? null,
      lokasi: b.sesiPraktik?.jadwal.poli.lokasi ?? b.slotPenunjang?.unit.lokasi ?? null,
      noSep: b.noSep,
      noRujukan: b.noRujukan ?? b.noSuratKontrol,
      keluhan: b.keluhan,
      didaftarkan: { sumber: LABEL_SUMBER[b.sumber] ?? b.sumber, akun: pemilik ? `akun ${pemilik}` : b.akunId ? 'akun pasien' : null, waktu: b.dibuatPada },
      pembayaran: b.pembayaran
        ? { jumlah: b.pembayaran.jumlah, metode: b.pembayaran.metode, status: b.pembayaran.status, kedaluwarsaPada: b.pembayaran.kedaluwarsaPada, dibayarPada: b.pembayaran.dibayarPada }
        : null,
      checkInDibuka: b.estimasiDilayani && b.jenis === 'POLI' ? jamWib(new Date(b.estimasiDilayani.getTime() - 60 * 60_000)) : null,
      dipindahDari: b.dipindahDari?.kodeBooking ?? null,
      dipindahKe: b.dipindahKe?.kodeBooking ?? null,
      jejak,
      nanti,
      pesan,
      tindakan,
    };
  }
}
