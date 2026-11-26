'use client';

import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import type { Poli } from '@/lib/tipe';

let cache: Promise<Poli[]> | null = null;
export const ambilPoli = () => (cache ??= api<Poli[]>('/poli', { publik: true }).catch((e) => ((cache = null), Promise.reject(e))));

/** Empat poli tampil sebagai chip; sisanya lewat daftar pilihan berbentuk chip. */
export function PilihPoli({ nilai, onPilih, utama = ['PD', 'AN', 'OG', 'BD'] }: { nilai: string; onPilih: (kode: string) => void; utama?: string[] }) {
  const [poli, setPoli] = useState<Poli[]>([]);
  useEffect(() => {
    ambilPoli().then(setPoli).catch(() => {});
  }, []);
  const chip = [...new Set([nilai, ...utama])].map((k) => poli.find((p) => p.kode === k)).filter((p): p is Poli => Boolean(p)).slice(0, 4);
  const lain = poli.filter((p) => !chip.includes(p));
  return (
    <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Pilih poli">
      {chip.map((p) => (
        <button key={p.kode} type="button" className={`chip ${p.kode === nilai ? 'chip-pilih' : ''}`} aria-pressed={p.kode === nilai} onClick={() => onPilih(p.kode)}>
          {p.nama.replace(/^Poli(klinik)?\s+/i, '')}
        </button>
      ))}
      {lain.length > 0 && (
        <label className="chip relative cursor-pointer hover:bg-navy-tipis">
          <span>+{lain.length} poli</span>
          <select
            className="absolute inset-0 cursor-pointer opacity-0"
            value=""
            aria-label="Poli lain"
            onChange={(e) => e.target.value && onPilih(e.target.value)}
          >
            <option value="">Poli lain…</option>
            {lain.map((p) => (
              <option key={p.kode} value={p.kode}>
                {p.nama}
              </option>
            ))}
          </select>
        </label>
      )}
    </div>
  );
}
