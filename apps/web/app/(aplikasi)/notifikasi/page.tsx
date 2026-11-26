'use client';

import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import type { Notifikasi } from '@/lib/tipe';
import { waktuRelatif } from '@/lib/format';
import { Halaman } from '@/components/kerangka';
import { Memuat, Pesan } from '@/components/ui';

export default function HalamanNotifikasi() {
  const [data, setData] = useState<{ belumDibaca: number; item: Notifikasi[] } | null>(null);
  const [galat, setGalat] = useState<string | null>(null);

  useEffect(() => {
    api<{ belumDibaca: number; item: Notifikasi[] }>('/notifikasi')
      .then((d) => {
        setData(d);
        if (d.belumDibaca > 0) api('/notifikasi/baca-semua', { method: 'POST' }).catch(() => {});
      })
      .catch((e) => setGalat(e.message));
  }, []);

  return (
    <Halaman judul="Notifikasi" kembali="/">
      {galat && <Pesan>{galat}</Pesan>}
      {!data ? (
        <Memuat />
      ) : data.item.length === 0 ? (
        <p className="py-10 text-[16px] text-tinta-2">Belum ada notifikasi. Pemberitahuan jadwal dan giliran Anda akan muncul di sini.</p>
      ) : (
        <ul className="daftar">
          {data.item.map((n) => (
            <li key={n.id} className="grid grid-cols-[10px_1fr] gap-3 border-b border-[#ECEFF3] px-4 py-4 last:border-0">
              <span className={`mt-2 h-2 w-2 rounded-full ${n.dibacaPada ? '' : 'bg-navy'}`} aria-label={n.dibacaPada ? undefined : 'Belum dibaca'} />
              <div>
                <div className="flex items-baseline justify-between gap-3">
                  <b className="text-[16px] text-navy-900">{n.judul}</b>
                  <span className="whitespace-nowrap text-[13px] text-tinta-3">{waktuRelatif(n.dibuatPada)}</span>
                </div>
                <p className="mt-1 whitespace-pre-line text-[15px] text-tinta-2">{n.isi}</p>
              </div>
            </li>
          ))}
        </ul>
      )}
    </Halaman>
  );
}
