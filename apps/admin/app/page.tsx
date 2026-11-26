'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Memuat } from '@firdaus/ui';
import { useSesi } from '@/components/penyedia';

/** Halaman awal menurut peran: perawat → antrean, admisi → loket, manajemen → hari ini, penunjang → papan unit, dokter penunjang → validasi. */
export default function Awal() {
  const { sesi, siap } = useSesi();
  const router = useRouter();
  useEffect(() => {
    if (!siap) return;
    const peran = sesi?.petugas.peran;
    const tujuan: Partial<Record<string, string>> = { ADMISI: '/loket', MANAJEMEN: '/hari-ini', IT: '/hari-ini', PETUGAS_PENUNJANG: '/penunjang', DOKTER_PENUNJANG: '/validasi' };
    router.replace(!sesi ? '/masuk' : (tujuan[peran ?? ''] ?? '/antrean'));
  }, [siap, sesi, router]);
  return (
    <div className="grid min-h-dvh place-items-center">
      <Memuat />
    </div>
  );
}
