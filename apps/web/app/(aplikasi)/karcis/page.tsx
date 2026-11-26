'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import type { Booking } from '@/lib/tipe';
import { Halaman } from '@/components/kerangka';
import { KarcisRingkas } from '@/components/karcis-ringkas';
import { Ikon } from '@/components/ikon';
import { Memuat, Pesan, StatusChip } from '@/components/ui';

export default function HalamanDaftarKarcis() {
  const [tab, setTab] = useState<'aktif' | 'riwayat'>('aktif');
  const [data, setData] = useState<Record<string, Booking[]>>({});
  const [galat, setGalat] = useState<string | null>(null);

  useEffect(() => {
    if (data[tab]) return;
    api<Booking[]>(`/booking?status=${tab}`)
      .then((b) => setData((d) => ({ ...d, [tab]: b })))
      .catch((e) => setGalat(e.message));
  }, [tab, data]);

  const isi = data[tab];

  return (
    <Halaman judul="Karcis saya" navBawah lebar="lebar">
      <div className="flex flex-col gap-5 pt-2">
        <div className="grid max-w-[420px] grid-cols-2 rounded-full bg-white p-1 shadow-[inset_0_0_0_1px_#A9B2C1]" role="tablist">
          {(['aktif', 'riwayat'] as const).map((t) => (
            <button
              key={t}
              role="tab"
              aria-selected={tab === t}
              onClick={() => setTab(t)}
              className={`min-h-11 rounded-full text-[15px] font-bold transition-colors ${tab === t ? 'bg-navy-wadah text-navy-900' : 'text-tinta-2 hover:bg-navy-tipis'}`}
            >
              {t === 'aktif' ? 'Aktif' : 'Riwayat'}
            </button>
          ))}
        </div>
        {galat && <Pesan>{galat}</Pesan>}
        {!isi ? (
          <Memuat />
        ) : isi.length === 0 ? (
          <div className="flex flex-col items-start gap-4 py-6">
            <p className="text-[16px] text-tinta-2">{tab === 'aktif' ? 'Belum ada karcis aktif.' : 'Belum ada riwayat kunjungan.'}</p>
            {tab === 'aktif' && (
              <Link href="/daftar" className="tombol tombol-isi">
                Daftar berobat
              </Link>
            )}
          </div>
        ) : tab === 'aktif' ? (
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {isi.map((b) => (
              <KarcisRingkas key={b.id} b={b} />
            ))}
          </div>
        ) : (
          <ul className="daftar">
            {isi.map((b) => (
              <li key={b.id}>
                <Link href={`/karcis/${b.kodeBooking}`} className="butir !grid-cols-[1fr_auto_20px]">
                  <span>
                    <b>
                      Poli {b.layanan?.poli.nama} · <span className="num">{b.nomorAntrean}</span>
                    </b>
                    <small>
                      {b.tanggalTeks} · {b.pasien.nama}
                    </small>
                  </span>
                  <StatusChip status={b.status} />
                  <Ikon nama="kanan" />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </Halaman>
  );
}
