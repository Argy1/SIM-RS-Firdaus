/**
 * Jam server. API bisa berjalan dengan jam demo (JAM_DEMO), jadi "sekarang" diambil
 * dari /kesehatan lalu dipakai sebagai selisih terhadap jam HP.
 */
import { useEffect, useState } from 'react';
import { api } from './api';

let selisih: number | null = null;
let memuat: Promise<number> | null = null;

export function muatSelisih(ulang = false) {
  if (ulang) memuat = null;
  memuat ??= api<{ waktuRs: string }>('/kesehatan', { publik: true })
    .then((k) => (selisih = new Date(k.waktuRs).getTime() - Date.now()))
    .catch(() => {
      memuat = null;
      return (selisih = selisih ?? 0);
    });
  return memuat;
}

export const sekarangServer = () => new Date(Date.now() + (selisih ?? 0));

/** Tanggal WIB (YYYY-MM-DD) menurut jam server. */
export const hariIniServer = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta' }).format(sekarangServer());

/** Jam server yang berdetak tiap `ms` (default 30 detik). */
export function useJamServer(ms = 30_000) {
  const [jam, setJam] = useState<Date>(sekarangServer());
  useEffect(() => {
    let aktif = true;
    muatSelisih().then(() => aktif && setJam(sekarangServer()));
    const t = setInterval(() => setJam(sekarangServer()), ms);
    return () => {
      aktif = false;
      clearInterval(t);
    };
  }, [ms]);
  return jam;
}

export const menitSejak = (iso: string | null, kini: Date | null) =>
  iso && kini ? Math.max(0, Math.round((kini.getTime() - new Date(iso).getTime()) / 60000)) : null;
