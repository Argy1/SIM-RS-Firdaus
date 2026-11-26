/**
 * Draf pendaftaran poli yang dibawa dari langkah ke langkah (satu layar per
 * keputusan; tombol Kembali Android mundur satu langkah tanpa kehilangan pilihan).
 */
import { useSyncExternalStore } from 'react';
import type { Penjamin, Pasien, Poli, Rujukan, Sesi } from './tipe';

export type Draf = {
  pasien?: Pasien;
  poli?: Poli;
  penjamin?: Penjamin;
  rujukan?: Rujukan;
  noPolis?: string;
  sesi?: Sesi;
  keluhan?: string;
  /** Saring jadwal ke satu dokter (dari profil dokter). */
  dokterId?: string;
};

let draf: Draf = {};
const pendengar = new Set<() => void>();

export function aturDraf(x: Partial<Draf>) {
  draf = { ...draf, ...x };
  pendengar.forEach((f) => f());
}
export function kosongkanDraf() {
  draf = {};
  pendengar.forEach((f) => f());
}
export const ambilDraf = () => draf;

export function useDraf() {
  return useSyncExternalStore(
    (f) => {
      pendengar.add(f);
      return () => void pendengar.delete(f);
    },
    () => draf,
  );
}

export const LANGKAH = ['pasien', 'poli', 'penjamin', 'jadwal', 'ringkasan'] as const;
export const JUDUL_LANGKAH: Record<(typeof LANGKAH)[number], string> = {
  pasien: 'Untuk siapa?',
  poli: 'Pilih poli',
  penjamin: 'Cara bayar',
  jadwal: 'Pilih jadwal dokter',
  ringkasan: 'Periksa pendaftaran',
};

export function tambahHari(iso: string, n: number) {
  const d = new Date(iso + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
