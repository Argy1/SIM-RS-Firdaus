import type { Booking } from './tipe';

export const LABEL_METODE: Record<string, string> = {
  QRIS: 'QRIS',
  VA_BCA: 'Virtual account BCA',
  VA_MANDIRI: 'Virtual account Mandiri',
  VA_BNI: 'Virtual account BNI',
  VA_BRI: 'Virtual account BRI',
};

/** Persiapan yang harus diingat pasien (puasa, bawa berkas). */
export function persiapanDari(b: Booking) {
  const p = b.penunjang;
  if (!p) return null;
  if (p.paketMcu?.persiapan) return p.paketMcu.persiapan;
  const puasa = Math.max(0, ...p.item.map((i) => i.puasaJam ?? 0));
  const lain = p.item.map((i) => i.persiapan).filter(Boolean) as string[];
  if (puasa) return `Puasa ${puasa} jam sebelum pemeriksaan, boleh minum air putih.${lain.length ? ` ${lain[0]}` : ''}`;
  return lain[0] ?? null;
}

export const STATUS_AKTIF = ['MENUNGGU_BAYAR', 'TERJADWAL', 'CHECK_IN', 'DIPANGGIL', 'DILAYANI'];
