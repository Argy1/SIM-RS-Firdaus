'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import type { ReactNode } from 'react';
import { Ikon, type NamaIkon } from './ikon';
import { DemoBadge } from './ui';

const TAB: { href: string; label: string; ikon: NamaIkon; cocok: (p: string) => boolean }[] = [
  { href: '/', label: 'Beranda', ikon: 'rumah', cocok: (p) => p === '/' },
  { href: '/karcis', label: 'Karcis', ikon: 'karcis', cocok: (p) => p.startsWith('/karcis') },
  { href: '/hasil', label: 'Hasil', ikon: 'dok', cocok: (p) => p.startsWith('/hasil') },
  { href: '/akun', label: 'Akun', ikon: 'orang', cocok: (p) => p.startsWith('/akun') },
];

const MENU_WEB = [
  { href: '/', label: 'Beranda', cocok: (p: string) => p === '/' },
  { href: '/daftar', label: 'Daftar berobat', cocok: (p: string) => p.startsWith('/daftar') },
  { href: '/karcis', label: 'Karcis saya', cocok: (p: string) => p.startsWith('/karcis') },
  { href: '/hasil', label: 'Hasil', cocok: (p: string) => p.startsWith('/hasil') },
  { href: '/akun', label: 'Akun & keluarga', cocok: (p: string) => p.startsWith('/akun') },
];

/** Bilah atas web (layar lebar): navy-900, logo lengkap, menu teks. */
export function BilahWeb({ nama }: { nama?: string | null }) {
  const p = usePathname();
  return (
    <header className="sticky top-0 z-30 hidden h-[72px] bg-navy-900 md:block">
      <div className="mx-auto flex h-full max-w-[1120px] items-center gap-8 px-6">
        <Link href="/" className="flex-none" aria-label="Firdaus Care, ke beranda">
          <img src="/logo-firdaus-hospital.png" alt="Firdaus Hospital" className="h-[30px] w-auto" />
        </Link>
        <nav className="flex h-full items-center gap-7 text-[15px] font-semibold text-[#C9D3E6]">
          {MENU_WEB.map((m) => (
            <Link
              key={m.href}
              href={m.href}
              className={`flex h-full items-center whitespace-nowrap transition-colors hover:text-white ${
                m.cocok(p) ? 'text-white shadow-[inset_0_-3px_0_#fff]' : ''
              }`}
            >
              {m.label}
            </Link>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-4 text-[15px] font-semibold text-[#C9D3E6]">
          <DemoBadge />
          <Link href="/notifikasi" className="grid h-12 w-12 place-items-center rounded-full hover:bg-white/10" aria-label="Notifikasi">
            <Ikon nama="lonceng" />
          </Link>
          {nama && <span className="whitespace-nowrap text-white">{nama}</span>}
        </div>
      </div>
    </header>
  );
}

/** Navigation bar Material 3 (layar HP). */
export function NavBawah() {
  const p = usePathname();
  return (
    <nav className="fixed inset-x-0 bottom-0 z-30 grid h-20 grid-cols-4 bg-navbar pt-3 md:hidden" aria-label="Navigasi utama">
      {TAB.map((t) => {
        const aktif = t.cocok(p);
        return (
          <Link
            key={t.href}
            href={t.href}
            aria-current={aktif ? 'page' : undefined}
            className={`flex flex-col items-center gap-1 text-[12px] ${aktif ? 'font-extrabold text-navy-900' : 'font-semibold text-tinta-2'}`}
          >
            <span className={`grid h-8 w-16 place-items-center rounded-2xl transition-colors ${aktif ? 'bg-navy-wadah' : ''}`}>
              <Ikon nama={t.ikon} className="h-[22px] w-[22px]" />
            </span>
            {t.label}
          </Link>
        );
      })}
    </nav>
  );
}

/**
 * Kerangka halaman: top app bar (HP) + judul halaman (laptop).
 * `kembali` = alamat tombol kembali; true = kembali ke halaman sebelumnya.
 */
export function Halaman({
  judul,
  kembali,
  aksi,
  navBawah = false,
  lebar = 'sempit',
  latar = 'layar',
  judulWeb = true,
  children,
}: {
  judul: string;
  kembali?: string | true;
  aksi?: ReactNode;
  navBawah?: boolean;
  lebar?: 'sempit' | 'lebar';
  latar?: 'layar' | 'meja';
  judulWeb?: boolean;
  children: ReactNode;
}) {
  const router = useRouter();
  const tombolKembali = kembali ? (
    <button
      type="button"
      onClick={() => (kembali === true ? router.back() : router.push(kembali))}
      className="grid h-12 w-12 flex-none place-items-center rounded-full text-tinta-2 hover:bg-navy-tipis"
      aria-label="Kembali"
    >
      <Ikon nama="kiri" />
    </button>
  ) : null;

  return (
    <div className={`min-h-dvh ${latar === 'meja' ? 'bg-meja' : 'bg-layar md:bg-meja'} ${navBawah ? 'pb-24 md:pb-16' : 'pb-16'}`}>
      {/* Top app bar HP */}
      <div className="sticky top-0 z-20 flex h-16 items-center gap-1 bg-inherit px-1 md:hidden">
        {tombolKembali ?? (
          <span className="grid h-12 w-12 place-items-center" aria-hidden="true">
            <span className="block h-[30px] w-[30px] overflow-hidden">
              <img src="/logo-firdaus-hospital.png" alt="" className="h-[30px] w-auto max-w-none" />
            </span>
          </span>
        )}
        <h1 className="ml-1 min-w-0 flex-1 truncate text-[20px] font-bold tracking-[-.01em] text-navy-900">{judul}</h1>
        <DemoBadge className="mr-1 flex-none" />
        {aksi}
      </div>

      <main className={`mx-auto px-4 md:px-6 ${lebar === 'lebar' ? 'max-w-[1120px]' : 'max-w-[720px]'}`}>
        {judulWeb && (
          <div className="hidden items-center gap-3 pb-6 pt-10 md:flex">
            {kembali && (
              <button
                type="button"
                onClick={() => (kembali === true ? router.back() : router.push(kembali))}
                className="grid h-12 w-12 flex-none place-items-center rounded-full text-tinta-2 hover:bg-white"
                aria-label="Kembali"
              >
                <Ikon nama="kiri" />
              </button>
            )}
            <h1 className="text-[32px] font-extrabold leading-tight tracking-[-.02em] text-navy-900">{judul}</h1>
            <div className="ml-auto">{aksi}</div>
          </div>
        )}
        {children}
      </main>
      {navBawah && <NavBawah />}
    </div>
  );
}
