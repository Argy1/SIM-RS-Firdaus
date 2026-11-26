'use client';

import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { ambilSesi, type SesiPetugas } from '@/lib/api';

type Snackbar = { pesan: string; jenis?: 'info' | 'galat'; aksi?: { label: string; onClick: () => void } };

const KonteksSesi = createContext<{ sesi: SesiPetugas | null; siap: boolean }>({ sesi: null, siap: false });
const KonteksSnackbar = createContext<(s: Snackbar) => void>(() => {});

export const useSesi = () => useContext(KonteksSesi);
export const useSnackbar = () => useContext(KonteksSnackbar);

export function Penyedia({ children }: { children: React.ReactNode }) {
  const [sesi, setSesi] = useState<SesiPetugas | null>(null);
  const [siap, setSiap] = useState(false);
  const [snack, setSnack] = useState<(Snackbar & { id: number }) | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => {
    const muat = () => setSesi(ambilSesi());
    muat();
    setSiap(true);
    window.addEventListener('fc-petugas', muat);
    window.addEventListener('storage', muat);
    return () => {
      window.removeEventListener('fc-petugas', muat);
      window.removeEventListener('storage', muat);
    };
  }, []);

  const tampilkan = useCallback((s: Snackbar) => {
    clearTimeout(timer.current);
    setSnack({ ...s, id: Date.now() });
    timer.current = setTimeout(() => setSnack(null), 5000);
  }, []);

  return (
    <KonteksSesi.Provider value={{ sesi, siap }}>
      <KonteksSnackbar.Provider value={tampilkan}>
        {children}
        <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-6 z-50 flex justify-center px-4">
          {snack && (
            <div
              key={snack.id}
              role={snack.jenis === 'galat' ? 'alert' : 'status'}
              className="snackbar-masuk pointer-events-auto flex min-h-12 max-w-[640px] items-center gap-6 rounded-[6px] bg-snackbar py-2 pl-4 pr-2 text-[15px] text-[#F2F4F8] shadow-[0_6px_14px_rgba(15,31,61,.25)]"
            >
              <span>{snack.pesan}</span>
              {snack.aksi && (
                <button
                  className="tombol tombol-teks !min-h-10 !text-[#B9CBF0] hover:!bg-white/10"
                  onClick={() => {
                    snack.aksi!.onClick();
                    setSnack(null);
                  }}
                >
                  {snack.aksi.label}
                </button>
              )}
            </div>
          )}
        </div>
      </KonteksSnackbar.Provider>
    </KonteksSesi.Provider>
  );
}
