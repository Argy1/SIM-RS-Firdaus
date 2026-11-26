'use client';

/**
 * Jam server. API bisa berjalan dengan jam demo (JAM_DEMO), jadi "sekarang" diambil
 * dari /kesehatan sekali lalu dipakai sebagai selisih terhadap jam perangkat.
 */
import { useEffect, useState } from 'react';
import { api } from './api';

let selisih: number | null = null;
let memuat: Promise<number> | null = null;

export function muatSelisih() {
  memuat ??= api<{ waktuRs: string }>('/kesehatan', { publik: true })
    .then((k) => (selisih = new Date(k.waktuRs).getTime() - Date.now()))
    .catch(() => (selisih = 0));
  return memuat;
}

export const sekarangServer = () => new Date(Date.now() + (selisih ?? 0));

/** Jam server yang berdetak tiap `ms` (default 30 detik). */
export function useJamServer(ms = 30_000) {
  const [jam, setJam] = useState<Date | null>(null);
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
