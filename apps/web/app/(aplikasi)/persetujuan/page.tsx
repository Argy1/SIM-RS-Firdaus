'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useState } from 'react';
import { api, GalatApi } from '@/lib/api';
import { Halaman } from '@/components/kerangka';
import { Ikon } from '@/components/ikon';
import { Karcis, Pesan } from '@/components/ui';

const VERSI = '2026-11';

const POIN = [
  'Data identitas dan nomor HP dipakai untuk pendaftaran dan pemberitahuan jadwal Anda.',
  'Data kepesertaan BPJS dicek ke BPJS Kesehatan hanya saat Anda mendaftar dengan BPJS.',
  'Hasil pemeriksaan hanya bisa dibuka oleh akun yang terhubung dengan pasien.',
  'Anda bisa meminta salinan atau penghapusan data lewat customer care.',
];

function IsiPersetujuan() {
  const router = useRouter();
  const ke = useSearchParams().get('ke') || '/';
  const [centang, setCentang] = useState(false);
  const [galat, setGalat] = useState<string | null>(null);
  const [sibuk, setSibuk] = useState(false);

  async function setuju() {
    setSibuk(true);
    try {
      await api('/akun/persetujuan', { body: { versi: VERSI } });
      router.replace(ke);
    } catch (e) {
      setGalat(e instanceof GalatApi ? e.message : 'Gagal menyimpan persetujuan.');
      setSibuk(false);
    }
  }

  return (
    <Halaman judul="Persetujuan privasi" latar="meja">
      <div className="flex flex-col gap-6 pt-2">
        <p className="text-[16px] text-tinta-2">Sebelum memakai Firdaus Care, mohon baca ringkasan cara kami menjaga data Anda.</p>
        <Karcis>
          <div className="kop">Ringkasan kebijakan privasi · versi {VERSI}</div>
          <ul className="mt-4 flex flex-col gap-3">
            {POIN.map((p) => (
              <li key={p} className="grid grid-cols-[24px_1fr] gap-3 text-[16px]">
                <Ikon nama="centang" className="mt-0.5 h-5 w-5 text-navy" />
                {p}
              </li>
            ))}
          </ul>
        </Karcis>
        <label className="flex cursor-pointer items-start gap-3 rounded-[14px] bg-white p-4 text-[16px] shadow-[inset_0_0_0_1px_#D3D9E2]">
          <input type="checkbox" className="mt-1 h-5 w-5 flex-none accent-navy" checked={centang} onChange={(e) => setCentang(e.target.checked)} />
          Saya sudah membaca dan menyetujui kebijakan privasi Firdaus Hospital.
        </label>
        {galat && <Pesan>{galat}</Pesan>}
        <button className="tombol tombol-isi w-full md:w-auto md:self-start" disabled={!centang || sibuk} onClick={setuju}>
          {sibuk ? 'Menyimpan…' : 'Setuju dan lanjut'}
        </button>
      </div>
    </Halaman>
  );
}

export default function HalamanPersetujuan() {
  return (
    <Suspense>
      <IsiPersetujuan />
    </Suspense>
  );
}
