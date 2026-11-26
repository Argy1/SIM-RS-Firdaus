/**
 * Utilitas tanggal untuk zona waktu RS (WIB, Asia/Jakarta).
 *
 * Kolom @db.Date disimpan sebagai tengah malam UTC (mis. 2026-11-24T00:00:00Z) agar
 * tanggalnya tidak bergeser. Semua tanggal kalender di kode memakai bentuk itu.
 */
export const ZONA_RS = 'Asia/Jakarta';

let selisihDemo: number | null = null;

/**
 * Waktu "sekarang" untuk aturan bisnis. Bila JAM_DEMO=HH:mm diisi, jam dinding
 * digeser ke jam tersebut (hari ini, WIB) lalu tetap berjalan, sehingga presentasi
 * dan uji otomatis tidak bergantung pada jam sebenarnya. Kosongkan di produksi.
 */
export function sekarang(): Date {
  const jam = process.env.JAM_DEMO;
  if (!jam || !/^\d{2}:\d{2}$/.test(jam)) return new Date();
  if (selisihDemo === null) {
    const asli = new Date();
    selisihDemo = waktuRs(hariIniRs(asli), jam).getTime() - asli.getTime();
  }
  return new Date(Date.now() + selisihDemo);
}

/** Tanggal kalender hari ini di WIB, sebagai Date tengah malam UTC. */
export function hariIniRs(sekarangIni: Date = sekarang()): Date {
  const [y, m, d] = new Intl.DateTimeFormat('en-CA', { timeZone: ZONA_RS })
    .format(sekarangIni)
    .split('-')
    .map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

/** "2026-11-24" → Date tengah malam UTC. */
export function tanggal(teks: string): Date {
  const [y, m, d] = teks.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

export function tambahHari(t: Date, hari: number): Date {
  return new Date(t.getTime() + hari * 86_400_000);
}

/** Hari ISO: 1 = Senin ... 7 = Minggu. */
export function hariIso(t: Date): number {
  const h = t.getUTCDay();
  return h === 0 ? 7 : h;
}

/** Date tengah malam UTC → "2026-11-24". */
export function formatTanggal(t: Date): string {
  return t.toISOString().slice(0, 10);
}

/** Gabungkan tanggal kalender + jam "HH:mm" WIB → instant (Date) yang benar. */
export function waktuRs(t: Date, jam: string): Date {
  const [h, m] = jam.split(':').map(Number);
  // WIB = UTC+7, tanpa daylight saving.
  return new Date(t.getTime() + (h * 60 + m - 7 * 60) * 60_000);
}
