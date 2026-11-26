/** Nama hari, indeks 1 = Senin ... 7 = Minggu (ISO). */
export const NAMA_HARI = ['', 'Senin', 'Selasa', 'Rabu', 'Kamis', "Jum'at", 'Sabtu', 'Minggu'] as const;

/** Nomor antrean tampil: kode poli + urutan 3 digit, mis. "PD-012". */
export function formatNomorAntrean(kode: string, urutan: number): string {
  return `${kode}-${String(urutan).padStart(3, '0')}`;
}

/** "2026-11-25" → "Rabu, 25 November 2026". */
export function formatTanggalPanjang(isoTanggal: string): string {
  return new Intl.DateTimeFormat('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(isoTanggal.slice(0, 10) + 'T00:00:00Z'));
}

/** Rupiah tanpa desimal, mis. 250000 → "Rp250.000". */
export function formatRupiah(nilai: number): string {
  return 'Rp' + Math.round(nilai).toLocaleString('id-ID');
}

/** "08:00" → jumlah menit sejak tengah malam. */
export function jamKeMenit(jam: string): number {
  const [h, m] = jam.split(':').map(Number);
  return h * 60 + m;
}

/** Jumlah menit sejak tengah malam → "08:00". */
export function menitKeJam(menit: number): string {
  const h = Math.floor(menit / 60) % 24;
  const m = menit % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

/**
 * Estimasi jam dilayani: jam mulai praktik + (urutan − 1) × durasi rata-rata.
 * Lihat docs/03-aturan-bisnis.md.
 */
export function estimasiJamDilayani(jamMulai: string, urutan: number, durasiRataMenit: number): string {
  return menitKeJam(jamKeMenit(jamMulai) + (urutan - 1) * durasiRataMenit);
}

/** Karakter kode booking: tanpa 0/O/1/I agar tidak tertukar saat dibacakan. */
const KARAKTER_KODE = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

/** Kode booking acak, mis. "FC-7K3P9Q". */
export function buatKodeBooking(acak: () => number = Math.random): string {
  let kode = '';
  for (let i = 0; i < 6; i++) kode += KARAKTER_KODE[Math.floor(acak() * KARAKTER_KODE.length)];
  return `FC-${kode}`;
}
