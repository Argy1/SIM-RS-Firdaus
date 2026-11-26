/** Komponen dunia "Karcis Antrean" (lihat DESIGN.md). */
import type { ReactNode } from 'react';
import type { StatusBooking } from '@firdaus/shared';
import { Ikon } from './ikon';

export function Karcis({ children, className = '', atasRata = false }: { children: ReactNode; className?: string; atasRata?: boolean }) {
  return (
    <div className="karcis-bayang">
      <div className={`karcis ${atasRata ? 'karcis-atas-rata' : ''} ${className}`}>{children}</div>
    </div>
  );
}

export function Baris({ label, children, className = '' }: { label: ReactNode; children: ReactNode; className?: string }) {
  return (
    <div className={`baris ${className}`}>
      <span>{label}</span>
      <i aria-hidden="true" />
      <b>{children}</b>
    </div>
  );
}

export function Sobek({ className = '' }: { className?: string }) {
  return <hr className={`sobek ${className}`} />;
}

export function Pips({ sisa, kuota }: { sisa: number; kuota: number }) {
  const total = Math.min(Math.max(kuota, 1), 10);
  const isi = Math.round((Math.min(sisa, kuota) / Math.max(kuota, 1)) * total);
  return (
    <span className="pips" aria-hidden="true">
      {Array.from({ length: total }, (_, i) => (
        <i key={i} className={i < isi ? '' : 'habis'} />
      ))}
    </span>
  );
}

const GAYA_STATUS: Record<StatusBooking, string> = {
  MENUNGGU_BAYAR: 'bg-navy-tipis text-navy',
  TERJADWAL: 'bg-navy-tipis text-navy',
  CHECK_IN: 'bg-navy-wadah text-navy-900',
  DIPANGGIL: 'bg-koral text-navy-900',
  DILAYANI: 'bg-navy-wadah text-navy-900',
  SELESAI: 'bg-white text-tinta shadow-[inset_0_0_0_1px_#A9B2C1]',
  DIBATALKAN: 'bg-batal text-tinta-3',
  TIDAK_HADIR: 'bg-batal text-tinta-3',
  KEDALUWARSA: 'bg-batal text-tinta-3',
};

/** Label status untuk pasien (aturan Penanda: koral hanya saat dipanggil). */
const LABEL_PASIEN: Record<StatusBooking, string> = {
  MENUNGGU_BAYAR: 'Menunggu pembayaran',
  TERJADWAL: 'Terjadwal',
  CHECK_IN: 'Sudah check-in',
  DIPANGGIL: 'Giliran Anda',
  DILAYANI: 'Sedang diperiksa',
  SELESAI: 'Selesai',
  DIBATALKAN: 'Dibatalkan',
  TIDAK_HADIR: 'Tidak hadir',
  KEDALUWARSA: 'Kedaluwarsa',
};

export function StatusChip({ status }: { status: StatusBooking }) {
  return <span className={`status-chip ${GAYA_STATUS[status]}`}>{LABEL_PASIEN[status]}</span>;
}

export function DemoBadge({ className = '' }: { className?: string }) {
  return (
    <span className={`inline-flex items-center rounded-[6px] bg-demo px-2 py-[3px] text-[12px] font-extrabold tracking-[.1em] text-demo-teks ${className}`}>
      MODE DEMO
    </span>
  );
}

export function Field({
  label,
  bantu,
  galat,
  children,
}: {
  label: string;
  bantu?: string;
  galat?: string | null;
  children: ReactNode;
}) {
  return (
    <label className={`field ${galat ? 'galat' : ''}`}>
      {children}
      <span className="label-field">{label}</span>
      {(galat || bantu) && <span className="bantu">{galat || bantu}</span>}
    </label>
  );
}

/** Kotak pesan galat/info di dalam halaman (bukan karcis). */
export function Pesan({ jenis = 'galat', children }: { jenis?: 'galat' | 'info'; children: ReactNode }) {
  return (
    <div
      role={jenis === 'galat' ? 'alert' : 'status'}
      className={`grid grid-cols-[24px_1fr] gap-3 rounded-[14px] bg-white px-4 py-3 text-[15px] ${
        jenis === 'galat' ? 'text-tinta shadow-[inset_0_0_0_1.5px_#B3261E]' : 'text-tinta-2 shadow-[inset_0_0_0_1px_#D3D9E2]'
      }`}
    >
      <Ikon nama={jenis === 'galat' ? 'peringatan' : 'info'} className={jenis === 'galat' ? 'text-merah' : 'text-navy'} />
      <div>{children}</div>
    </div>
  );
}

export function Memuat({ teks = 'Memuat…' }: { teks?: string }) {
  return (
    <div className="flex items-center gap-3 py-10 text-[15px] text-tinta-3" role="status">
      <span className="h-5 w-5 animate-spin rounded-full border-2 border-titik border-t-navy" aria-hidden="true" />
      {teks}
    </div>
  );
}
