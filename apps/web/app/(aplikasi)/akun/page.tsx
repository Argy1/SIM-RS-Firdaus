'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { LABEL_HUBUNGAN } from '@firdaus/shared';
import { api, keluar } from '@/lib/api';
import type { Akun, Pasien } from '@/lib/tipe';
import { Halaman } from '@/components/kerangka';
import { Ikon } from '@/components/ikon';
import { Baris, Memuat, Pesan } from '@/components/ui';

const STATUS_PASIEN = {
  TERVERIFIKASI: { teks: 'Terverifikasi', gaya: 'bg-white text-tinta shadow-[inset_0_0_0_1px_#A9B2C1]' },
  BARU: { teks: 'Verifikasi di loket', gaya: 'bg-navy-tipis text-navy' },
  GANDA: { teks: 'Data dicek petugas', gaya: 'bg-navy-tipis text-navy' },
} as const;

export default function HalamanAkun() {
  const router = useRouter();
  const [akun, setAkun] = useState<Akun | null>(null);
  const [pasien, setPasien] = useState<Pasien[] | null>(null);
  const [galat, setGalat] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([api<Akun>('/akun/saya'), api<Pasien[]>('/akun/pasien')])
      .then(([a, p]) => {
        setAkun(a);
        setPasien(p);
      })
      .catch((e) => setGalat(e.message));
  }, []);

  return (
    <Halaman judul="Akun & keluarga" navBawah>
      {galat && <Pesan>{galat}</Pesan>}
      {!akun || !pasien ? (
        <Memuat />
      ) : (
        <div className="flex flex-col gap-6 pt-2">
          <section className="rounded-[16px] bg-white px-5 py-4 shadow-[0_1px_2px_rgba(15,31,61,.06)]">
            <Baris label="Nama akun">{akun.nama ?? '-'}</Baris>
            <Baris label="Nomor HP">
              <span className="num">{akun.noHp}</span>
            </Baris>
            <Baris label="Kebijakan privasi">{akun.versiPrivasiDisetujui ? `Disetujui (${akun.versiPrivasiDisetujui})` : 'Belum'}</Baris>
          </section>

          <section className="flex flex-col gap-3">
            <div className="flex items-end justify-between">
              <h2 className="text-[20px] font-bold tracking-[-.01em] text-navy-900">Pasien di akun ini</h2>
              <span className="text-[14px] text-tinta-3">{pasien.length} dari 10</span>
            </div>
            <ul className="daftar">
              {pasien.map((p) => {
                const s = STATUS_PASIEN[p.statusVerifikasi];
                return (
                  <li key={p.id} className="butir !grid-cols-[40px_1fr_auto]">
                    <span className="ik">{p.nama.slice(0, 1)}</span>
                    <span>
                      <b>{p.nama}</b>
                      <small>
                        {p.hubungan ? LABEL_HUBUNGAN[p.hubungan] : ''} · {p.umur} tahun{p.noRm ? ` · RM ${p.noRm}` : ''}
                        {p.noBpjs ? ' · BPJS' : ''}
                      </small>
                    </span>
                    <span className={`status-chip ${s.gaya}`}>{s.teks}</span>
                  </li>
                );
              })}
            </ul>
            <Link href="/hubungkan?kembali=/akun" className="tombol tombol-tonal self-start">
              <Ikon nama="tambah" />
              Tambah anggota keluarga
            </Link>
          </section>

          <button
            className="tombol tombol-teks self-start"
            onClick={async () => {
              await keluar();
              router.replace('/masuk');
            }}
          >
            <Ikon nama="keluar" />
            Keluar dari akun
          </button>
        </div>
      )}
    </Halaman>
  );
}
