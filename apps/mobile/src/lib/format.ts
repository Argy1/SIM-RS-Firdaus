/** Format tanggal & jam WIB untuk tampilan. */

export function jamWib(iso: string | Date) {
  return new Intl.DateTimeFormat('id-ID', { timeZone: 'Asia/Jakarta', hour: '2-digit', minute: '2-digit', hour12: false })
    .format(new Date(iso))
    .replace(':', '.');
}

export function tanggalPendek(isoTanggal: string) {
  return new Intl.DateTimeFormat('id-ID', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' }).format(
    new Date(isoTanggal.slice(0, 10) + 'T00:00:00Z'),
  );
}

export function tanggalPanjang(isoTanggal: string) {
  return new Intl.DateTimeFormat('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(
    new Date(isoTanggal.slice(0, 10) + 'T00:00:00Z'),
  );
}

export function waktuRelatif(iso: string) {
  const menit = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (menit < 1) return 'baru saja';
  if (menit < 60) return `${menit} menit lalu`;
  const jam = Math.round(menit / 60);
  if (jam < 24) return `${jam} jam lalu`;
  return new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short', timeZone: 'Asia/Jakarta' }).format(new Date(iso));
}

/** "09:00" → "09.00" (penulisan jam di Indonesia). */
export const jam = (j: string) => j.replace(':', '.');

export function hariIniWib() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta' }).format(new Date());
}

/** Sapaan menurut jam WIB; berikan jam server agar ikut jam demo. */
export function salam(kini: Date = new Date()) {
  const h = Number(new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Jakarta', hour: '2-digit', hour12: false }).format(kini));
  if (h < 11) return 'Selamat pagi';
  if (h < 15) return 'Selamat siang';
  if (h < 18) return 'Selamat sore';
  return 'Selamat malam';
}

export const rupiah = (n: number) => `Rp${n.toLocaleString('id-ID')}`;

/** Tanggal WIB (YYYY-MM-DD) n hari dari hari ini. */
export function tanggalDariHariIni(n: number) {
  const d = new Date(Date.now() + n * 86_400_000);
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta' }).format(d);
}
