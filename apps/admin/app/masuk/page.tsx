'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Baris, DemoBadge, Field, Karcis, Pesan } from '@firdaus/ui';
import { api, pesanGalat, simpanSesi, type SesiPetugas } from '@/lib/api';
import { useSesi } from '@/components/penyedia';

/** Akun demo petugas (data seed, kata sandi sama untuk semua). */
const AKUN_DEMO = [
  { username: 'perawat.pd', peran: 'Perawat Poli Penyakit Dalam' },
  { username: 'admisi', peran: 'Loket admisi' },
  { username: 'lab', peran: 'Petugas laboratorium' },
  { username: 'dr.lab', peran: 'Dokter validasi lab' },
  { username: 'manajemen', peran: 'Manajemen RS' },
  { username: 'admin', peran: 'Semua menu (superadmin)' },
];

export default function HalamanMasuk() {
  const router = useRouter();
  const { sesi, siap } = useSesi();
  const [username, setUsername] = useState('');
  const [kataSandi, setKataSandi] = useState('');
  const [galat, setGalat] = useState<string | null>(null);
  const [proses, setProses] = useState(false);

  useEffect(() => {
    if (siap && sesi) router.replace('/');
  }, [siap, sesi, router]);

  async function kirim(e: React.FormEvent) {
    e.preventDefault();
    setGalat(null);
    setProses(true);
    try {
      const hasil = await api<SesiPetugas>('/auth/petugas/masuk', { body: { username: username.trim(), kataSandi }, publik: true });
      simpanSesi({ accessToken: hasil.accessToken, refreshToken: hasil.refreshToken, petugas: hasil.petugas });
      router.replace('/');
    } catch (err) {
      setGalat(pesanGalat(err));
    } finally {
      setProses(false);
    }
  }

  return (
    <main className="grid min-h-dvh place-items-center px-6 py-12">
      <div className="grid w-full max-w-[960px] items-center gap-12 md:grid-cols-[1fr_380px]">
        <div>
          <div className="mb-10 flex items-center gap-[14px]">
            <span className="flex rounded-[12px] bg-navy-900 px-[14px] py-[10px]">
              <img src="/logo-firdaus-hospital.png" alt="Logo Firdaus Hospital" className="block h-[34px] w-auto" />
            </span>
            <span className="text-[15px] leading-[1.35] text-tinta-2">
              <b className="block text-[18px] text-navy-900">Firdaus Care</b>Meja petugas
            </span>
          </div>
          <h1 className="m-0 mb-4 max-w-[14ch] text-[44px] font-extrabold leading-[1.05] tracking-[-.03em] text-navy-900 [text-wrap:balance]">
            Masuk untuk mulai melayani.
          </h1>
          <p className="m-0 max-w-[46ch] text-[17px] text-tinta-2">
            Papan antrean poli, loket admisi, jadwal dokter, dan ringkasan hari ini. Semua perubahan langsung terlihat di HP pasien dan TV ruang
            tunggu.
          </p>
        </div>

        <Karcis className="!px-6 !pb-8 !pt-7">
          <div className="mb-5 flex items-center justify-between">
            <span className="kop">Masuk petugas</span>
            <DemoBadge />
          </div>
          <form onSubmit={kirim} className="flex flex-col gap-5">
            <Field label="Nama pengguna">
              <input className="kotak" autoComplete="username" value={username} onChange={(e) => setUsername(e.target.value)} required autoFocus />
            </Field>
            <Field label="Kata sandi">
              <input
                className="kotak"
                type="password"
                autoComplete="current-password"
                value={kataSandi}
                onChange={(e) => setKataSandi(e.target.value)}
                required
              />
            </Field>
            {galat && <Pesan>{galat}</Pesan>}
            <button className="tombol tombol-isi w-full" disabled={proses}>
              {proses ? 'Memeriksa…' : 'Masuk'}
            </button>
          </form>
          <hr className="sobek -mx-6 my-5" />
          <div className="label mb-1">Akun demo · kata sandi firdaus123</div>
          {AKUN_DEMO.map((a) => (
            <button
              key={a.username}
              type="button"
              className="block w-full rounded-[6px] text-left hover:bg-navy-tipis"
              onClick={() => {
                setUsername(a.username);
                setKataSandi('firdaus123');
              }}
            >
              <Baris label={a.peran} className="!text-[14px]">
                {a.username}
              </Baris>
            </button>
          ))}
        </Karcis>
      </div>
    </main>
  );
}
