import { jamKeMenit } from '@firdaus/shared';
import { formatTanggal, tambahHari, waktuRs } from '../common/waktu';

export type JenisKuota = 'JKN' | 'NON_JKN';

/** Status booking yang tidak lagi memakai kuota. */
export const STATUS_LEPAS_KUOTA = ['DIBATALKAN', 'KEDALUWARSA'] as const;
export const SUMBER_ONLINE = ['APP', 'WEB', 'MOBILE_JKN'] as const;

export type SesiUntukCek = {
  tanggal: Date;
  jamMulai: string;
  jamSelesai: string;
  status: 'BUKA' | 'PENUH' | 'CUTI' | 'LIBUR' | 'SELESAI';
  kuotaJkn: number;
  kuotaNonJkn: number;
  terpakaiJkn: number;
  terpakaiNonJkn: number;
  jadwal: { jenisKlinik: 'REGULER' | 'EKSEKUTIF' | 'SUNDAY'; persenOnline: number; poli: { terimaBpjs: boolean } };
};

export type AturanKetersediaan = {
  sekarang: Date;
  hariIni: Date;
  hariKeDepan: number;
  tutupMenitSebelumSelesai: number;
  bpjsDiKlinikKhusus: boolean;
};

export function kuotaOnline(kuota: number, persen: number) {
  return kuota > 0 ? Math.max(1, Math.floor((kuota * persen) / 100)) : 0;
}

const ALASAN_STATUS = {
  CUTI: 'Dokter berhalangan praktik',
  LIBUR: 'Hari libur',
  PENUH: 'Kuota penuh',
  SELESAI: 'Sesi sudah selesai',
} as const;

/**
 * Menghitung sisa kuota & apakah sesi bisa dipesan online untuk jenis penjamin tertentu.
 * Fungsi murni: dipakai oleh daftar ketersediaan dan diulang di dalam transaksi booking
 * (setelah baris sesi dikunci) agar hasilnya pasti.
 */
export function hitungKetersediaan(
  sesi: SesiUntukCek,
  jenis: JenisKuota,
  terpakaiOnline: number,
  aturan: AturanKetersediaan,
) {
  const kuota = jenis === 'JKN' ? sesi.kuotaJkn : sesi.kuotaNonJkn;
  const terpakai = jenis === 'JKN' ? sesi.terpakaiJkn : sesi.terpakaiNonJkn;
  const batasOnline = kuotaOnline(kuota, sesi.jadwal.persenOnline);
  const sisa = Math.max(0, Math.min(batasOnline - terpakaiOnline, kuota - terpakai));

  let alasan: string | null = null;
  const tgl = formatTanggal(sesi.tanggal);
  if (sesi.status !== 'BUKA') alasan = ALASAN_STATUS[sesi.status];
  else if (tgl < formatTanggal(aturan.hariIni)) alasan = 'Tanggal sudah lewat';
  else if (sesi.tanggal > tambahHari(aturan.hariIni, aturan.hariKeDepan)) alasan = `Pendaftaran dibuka H-${aturan.hariKeDepan}`;
  else if (
    tgl === formatTanggal(aturan.hariIni) &&
    aturan.sekarang.getTime() >= waktuRs(sesi.tanggal, sesi.jamSelesai).getTime() - aturan.tutupMenitSebelumSelesai * 60_000
  )
    alasan = 'Pendaftaran untuk sesi ini sudah ditutup';
  else if (jenis === 'JKN' && !sesi.jadwal.poli.terimaBpjs) alasan = 'Poli ini tidak melayani BPJS';
  else if (jenis === 'JKN' && sesi.jadwal.jenisKlinik !== 'REGULER' && !aturan.bpjsDiKlinikKhusus)
    alasan = 'Khusus pasien umum/asuransi';
  else if (kuota === 0) alasan = jenis === 'JKN' ? 'Tidak ada kuota BPJS di sesi ini' : 'Tidak ada kuota di sesi ini';
  else if (sisa <= 0) alasan = 'Kuota online penuh';

  return {
    jenisKuota: jenis,
    kuota,
    kuotaOnline: batasOnline,
    terpakai,
    sisa: alasan ? 0 : sisa,
    bisaDipesan: alasan === null,
    alasan,
  };
}

/** Durasi sesi dalam menit (dipakai untuk validasi). */
export const durasiSesi = (s: { jamMulai: string; jamSelesai: string }) => jamKeMenit(s.jamSelesai) - jamKeMenit(s.jamMulai);
