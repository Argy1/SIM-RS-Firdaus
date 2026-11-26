'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Memuat } from '@firdaus/ui';
import { Rel } from '@/components/kerangka';
import { useSesi } from '@/components/penyedia';

export default function TataLetakPetugas({ children }: { children: React.ReactNode }) {
  const { sesi, siap } = useSesi();
  const router = useRouter();

  useEffect(() => {
    if (siap && !sesi) router.replace('/masuk');
  }, [siap, sesi, router]);

  if (!sesi) {
    return (
      <div className="grid min-h-dvh place-items-center">
        <Memuat />
      </div>
    );
  }
  return (
    <div className="grid min-h-dvh grid-cols-[88px_minmax(0,1fr)]">
      <Rel />
      <main className="flex min-w-0 flex-col gap-[14px] px-6 pb-6 pt-[18px]">{children}</main>
    </div>
  );
}
