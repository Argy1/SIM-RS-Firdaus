'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Suspense } from 'react';
import { Halaman } from '@/components/kerangka';
import { Karcis } from '@/components/ui';

const NAMA: Record<string, string> = {
  lab: 'Laboratorium',
  radiologi: 'Radiologi & CT Scan',
  mcu: 'Medical Check Up',
  hd: 'Hemodialisa',
  rehab: 'Rehabilitasi medik',
  'rawat-inap': 'Rawat inap',
  hasil: 'Hasil pemeriksaan',
};

function Isi() {
  const kunci = useSearchParams().get('layanan') ?? '';
  const nama = NAMA[kunci] ?? 'Layanan ini';
  return (
    <Halaman judul={nama} kembali="/">
      <div className="flex flex-col gap-6 pt-2">
        <Karcis>
          <div className="kop">Segera hadir</div>
          <p className="mt-3 text-[20px] font-bold text-navy-900">{nama} sedang disiapkan</p>
          <p className="mt-2 text-[16px] text-tinta-2">
            Pendaftaran {nama.toLowerCase()} dibuat di tahap berikutnya prototipe ini. Untuk sekarang, Anda bisa mendaftar ke poli spesialis.
          </p>
        </Karcis>
        <Link href="/daftar" className="tombol tombol-isi self-start">
          Daftar ke poli spesialis
        </Link>
      </div>
    </Halaman>
  );
}

export default function HalamanSegera() {
  return (
    <Suspense>
      <Isi />
    </Suspense>
  );
}
