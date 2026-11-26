'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { JejakMini } from '@firdaus/ui/jejak';
import { api } from '@/lib/api';
import type { HasilRingkas } from '@/lib/tipe';
import { tanggalPendek } from '@/lib/format';
import { Halaman } from '@/components/kerangka';
import { Ikon } from '@/components/ikon';
import { Karcis, Memuat, Pesan } from '@/components/ui';

const LABEL: Record<HasilRingkas['labelTahap'], { teks: string; kelas: string }> = {
  terbit: { teks: 'terbit', kelas: 'bg-navy-tipis text-navy' },
  divalidasi: { teks: 'divalidasi', kelas: 'bg-white text-tinta shadow-[inset_0_0_0_1px_#A9B2C1]' },
  diproses: { teks: 'diproses', kelas: 'bg-batal text-tinta-3' },
  terjadwal: { teks: 'terjadwal', kelas: 'bg-batal text-tinta-3' },
};
const UNIT: Record<string, string> = { LAB: 'Lab', RADIOLOGI: 'Radiologi', MCU: 'MCU' };

export default function HalamanHasil() {
  const [data, setData] = useState<HasilRingkas[] | null>(null);
  const [galat, setGalat] = useState<string | null>(null);
  const [pasien, setPasien] = useState<string | null>(null);

  useEffect(() => {
    api<HasilRingkas[]>('/hasil')
      .then(setData)
      .catch((e) => setGalat(e.message));
  }, []);

  const daftarPasien = useMemo(() => [...new Map((data ?? []).map((h) => [h.pasien.id, h.pasien.nama])).entries()], [data]);
  const tampil = (data ?? []).filter((h) => !pasien || h.pasien.id === pasien);

  return (
    <Halaman judul="Hasil pemeriksaan" navBawah lebar="lebar">
      {galat && <Pesan>{galat}</Pesan>}
      {!data && !galat && <Memuat />}
      {data && !data.length && (
        <Karcis className="!px-6 !pb-7 !pt-6 md:max-w-[440px]">
          <div className="kop">Hasil pemeriksaan</div>
          <p className="mt-3 text-[18px] font-bold text-navy-900">Belum ada hasil</p>
          <p className="mt-1 text-[15px] text-tinta-2">Hasil lab, radiologi, dan MCU muncul di sini setelah divalidasi dokter.</p>
          <Link href="/penunjang/periksa?unit=lab" className="tombol tombol-isi mt-5 w-full">
            Daftar pemeriksaan lab
          </Link>
        </Karcis>
      )}
      {data && data.length > 0 && (
        <div className="grid gap-6 pt-2 md:grid-cols-[1fr_320px] md:gap-12">
          <section className="flex flex-col gap-4">
            {daftarPasien.length > 1 && (
              <div className="flex flex-wrap gap-2" role="group" aria-label="Saring per pasien">
                <button type="button" className={`chip !h-10 ${!pasien ? 'chip-pilih' : ''}`} aria-pressed={!pasien} onClick={() => setPasien(null)}>
                  Semua
                </button>
                {daftarPasien.map(([id, nama]) => (
                  <button key={id} type="button" className={`chip !h-10 ${pasien === id ? 'chip-pilih' : ''}`} aria-pressed={pasien === id} onClick={() => setPasien(id)}>
                    {nama.split(' ')[0]}
                  </button>
                ))}
              </div>
            )}
            <ul className="daftar m-0 list-none p-0">
              {tampil.map((h) => (
                <li key={h.kodeBooking}>
                  <Link href={h.hasilId ? `/hasil/${h.hasilId}` : `/karcis/${h.kodeBooking}`} className="butir !grid-cols-[1fr_auto_20px] !gap-x-3">
                    <span className="min-w-0">
                      <b className="truncate">{h.judul}</b>
                      <small>
                        {UNIT[h.jenis] ?? h.jenis} · {h.pasien.nama.split(' ')[0]} · {tanggalPendek(h.tanggal)}
                      </small>
                    </span>
                    <span className="flex flex-col items-end gap-1.5">
                      <span className={`status-chip !h-6 !text-[12px] ${LABEL[h.labelTahap].kelas}`}>{LABEL[h.labelTahap].teks}</span>
                      <JejakMini tahap={h.tahap} />
                    </span>
                    <Ikon nama="kanan" />
                  </Link>
                </li>
              ))}
            </ul>
          </section>
          <aside className="hidden md:block">
            <p className="text-[15px] text-tinta-2">
              Lima titik di setiap baris adalah jejak hasil: terdaftar, diperiksa, diunggah, divalidasi dokter, dan terbit. Hasil baru bisa dibuka setelah divalidasi dokter.
            </p>
          </aside>
        </div>
      )}
    </Halaman>
  );
}
