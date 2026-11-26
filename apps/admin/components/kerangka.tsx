'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import type { ReactNode } from 'react';
import { DemoBadge, Ikon, type NamaIkon } from '@firdaus/ui';
import { keluar, type Peran } from '@/lib/api';
import { useSesi } from './penyedia';

type ItemRel = { href: string; label: string; ikon: NamaIkon; peran?: Peran[]; segera?: boolean };

const MENU: ItemRel[] = [
  { href: '/antrean', label: 'Antrean', ikon: 'papan', peran: ['PERAWAT_POLI', 'ADMISI', 'MANAJEMEN', 'IT'] },
  { href: '/hari-ini', label: 'Hari ini', ikon: 'grafik' },
  { href: '/booking', label: 'Booking', ikon: 'karcis' },
  { href: '/laporan', label: 'Laporan', ikon: 'laporan', peran: ['MANAJEMEN', 'IT'] },
  { href: '/pengingat', label: 'Pengingat', ikon: 'lonceng', peran: ['ADMISI', 'MANAJEMEN', 'IT'] },
  { href: '/loket', label: 'Loket', ikon: 'loket', peran: ['ADMISI'] },
  { href: '/jadwal', label: 'Jadwal', ikon: 'kalender', peran: ['PERAWAT_POLI', 'ADMISI', 'MANAJEMEN', 'IT'] },
  { href: '/penunjang', label: 'Penunjang', ikon: 'lab', peran: ['PETUGAS_PENUNJANG', 'MANAJEMEN', 'ADMISI'] },
  { href: '/validasi', label: 'Validasi', ikon: 'centang', peran: ['DOKTER_PENUNJANG', 'MANAJEMEN'] },
];
const MENU_BAWAH: ItemRel[] = [
  { href: '/wa', label: 'WA demo', ikon: 'pesan' },
  { href: '/integrasi', label: 'Integrasi', ikon: 'sinyal', peran: ['IT', 'MANAJEMEN'] },
];

export const bolehBuka = (peran: Peran | undefined, item?: { peran?: Peran[] }) =>
  !item?.peran || peran === 'SUPERADMIN' || (peran !== undefined && item.peran.includes(peran));

function Item({ item, aktif }: { item: ItemRel; aktif: boolean }) {
  return (
    <Link href={item.href} className={`it ${item.segera ? 'mati' : ''}`} aria-current={aktif ? 'page' : undefined}>
      <span>
        <Ikon nama={item.ikon} />
      </span>
      {item.label}
    </Link>
  );
}

/** Rel navigasi ringkas (ikon + label) untuk PC & tablet. */
export function Rel() {
  const jalur = usePathname();
  const { sesi } = useSesi();
  const peran = sesi?.petugas.peran;
  const tampil = (daftar: ItemRel[]) => daftar.filter((m) => bolehBuka(peran, m));
  return (
    <nav className="rail sticky top-0 h-dvh" aria-label="Navigasi petugas">
      <Link href="/antrean" className="tanda" aria-label="Firdaus Care, ke halaman antrean">
        <img src="/logo-firdaus-hospital.png" alt="" />
      </Link>
      {tampil(MENU).map((m) => (
        <Item key={m.href} item={m} aktif={jalur.startsWith(m.href)} />
      ))}
      <div className="mt-auto flex flex-col items-center gap-1">
        {tampil(MENU_BAWAH).map((m) => (
          <Item key={m.href} item={m} aktif={jalur.startsWith(m.href)} />
        ))}
      </div>
    </nav>
  );
}

/** Baris atas halaman: judul, isi kiri (filter), lalu demo badge & petugas di kanan. */
export function BilahAtas({ judul, children, kanan }: { judul: string; children?: ReactNode; kanan?: ReactNode }) {
  const { sesi } = useSesi();
  const router = useRouter();
  const nama = sesi?.petugas.nama ?? '';
  return (
    <header className="flex min-h-12 flex-wrap items-center gap-x-3 gap-y-2">
      <h1 className="mr-3 whitespace-nowrap text-[24px] font-extrabold tracking-[-.02em] text-navy-900">{judul}</h1>
      {children}
      <div className="ml-auto flex items-center gap-3">
        {kanan}
        <DemoBadge />
        <details className="relative">
          <summary className="flex cursor-pointer list-none items-center gap-[10px] whitespace-nowrap rounded-full py-1 pl-1 pr-3 text-[14px] font-bold text-navy-900 hover:bg-navy-tipis [&::-webkit-details-marker]:hidden">
            <i className="grid h-9 w-9 place-items-center rounded-full bg-navy-wadah not-italic font-extrabold" aria-hidden="true">
              {nama.replace(/^(Ns\.|dr\.)\s*/i, '').charAt(0)}
            </i>
            <span className="max-xl:hidden">{nama}</span>
          </summary>
          <div className="absolute right-0 top-12 z-30 w-64 rounded-[12px] bg-white p-2 shadow-[0_8px_24px_rgba(15,31,61,.18)]">
            <div className="px-3 py-2 text-[13px] text-tinta-3">
              Masuk sebagai <b className="block text-[14px] text-tinta">{nama}</b>
            </div>
            <button
              className="tombol tombol-teks w-full !justify-start"
              onClick={async () => {
                await keluar();
                router.replace('/masuk');
              }}
            >
              <Ikon nama="keluar" />
              Keluar
            </button>
          </div>
        </details>
      </div>
    </header>
  );
}
