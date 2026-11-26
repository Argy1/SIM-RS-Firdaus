'use client';

import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { BilahWeb } from '@/components/kerangka';
import { useSesi } from '@/components/penyedia';
import { Memuat } from '@/components/ui';
import { api } from '@/lib/api';
import type { Akun } from '@/lib/tipe';

/** Semua halaman di grup ini wajib masuk; tanpa sesi diarahkan ke /masuk. */
export default function LayoutAplikasi({ children }: { children: React.ReactNode }) {
  const { sesi, siap } = useSesi();
  const router = useRouter();
  const path = usePathname();
  const [nama, setNama] = useState<string | null>(null);

  useEffect(() => {
    if (siap && !sesi) router.replace(`/masuk?ke=${encodeURIComponent(path)}`);
  }, [siap, sesi, router, path]);

  useEffect(() => {
    if (!sesi) return;
    api<Akun>('/akun/saya')
      .then((a) => setNama(a.nama ?? a.noHp))
      .catch(() => {});
  }, [sesi]);

  if (!siap || !sesi) {
    return (
      <div className="mx-auto max-w-[720px] px-4">
        <Memuat />
      </div>
    );
  }
  return (
    <>
      <BilahWeb nama={nama} />
      {children}
    </>
  );
}
