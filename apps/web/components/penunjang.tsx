'use client';

import type { Pasien, SlotPenunjang } from '@/lib/tipe';
import { jam } from '@/lib/format';

/** Pilih pasien (anggota keluarga di akun) sebagai chip. */
export function PilihPasien({ pasien, nilai, onPilih }: { pasien: Pasien[]; nilai: string | null; onPilih: (p: Pasien) => void }) {
  if (!pasien.length) {
    return (
      <p className="text-[15px] text-tinta-2">
        Belum ada data pasien di akun ini.{' '}
        <a href="/hubungkan" className="font-bold text-navy underline decoration-navy-wadah decoration-2 underline-offset-4">
          Tambahkan data pasien
        </a>
      </p>
    );
  }
  return (
    <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Pasien">
      {pasien.map((p) => (
        <button key={p.id} type="button" role="radio" aria-checked={p.id === nilai} className={`chip !h-10 !text-[15px] ${p.id === nilai ? 'chip-pilih' : ''}`} onClick={() => onPilih(p)}>
          {p.nama.split(' ').slice(0, 2).join(' ')}
        </button>
      ))}
    </div>
  );
}

/** Tanggal yang punya slot; tanggal tanpa slot tersisa tetap tampil tapi tidak bisa dipilih. */
export function PilihTanggal({ slot, nilai, onPilih, maks = 10 }: { slot: SlotPenunjang[]; nilai: string | null; onPilih: (t: string) => void; maks?: number }) {
  const per = new Map<string, { hari: string; bisa: boolean }>();
  for (const s of slot) {
    const ada = per.get(s.tanggal);
    per.set(s.tanggal, { hari: s.hari, bisa: (ada?.bisa ?? false) || s.bisaDipesan });
  }
  const daftar = [...per.entries()].slice(0, maks);
  return (
    <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1" role="radiogroup" aria-label="Tanggal">
      {daftar.map(([t, v]) => (
        <button
          key={t}
          type="button"
          role="radio"
          aria-checked={t === nilai}
          disabled={!v.bisa}
          className={`tgl-chip ${t === nilai ? 'pilih' : ''}`}
          onClick={() => onPilih(t)}
          aria-label={`${v.hari} ${Number(t.slice(8))}${v.bisa ? '' : ', penuh'}`}
        >
          {v.hari.slice(0, 3)}
          <b>{Number(t.slice(8))}</b>
        </button>
      ))}
      {!daftar.length && <p className="text-[15px] text-tinta-3">Belum ada jadwal dalam dua minggu ke depan.</p>}
    </div>
  );
}

/** Grid jam per slot: terisi dicoret, tidak disembunyikan. */
export function GridJam({ slot, nilai, onPilih }: { slot: SlotPenunjang[]; nilai: string | null; onPilih: (s: SlotPenunjang) => void }) {
  const pagi = slot.filter((s) => s.jamMulai < '12:00');
  const siang = slot.filter((s) => s.jamMulai >= '12:00');
  const grup = (judul: string, isi: SlotPenunjang[]) =>
    isi.length > 0 && (
      <div>
        <div className="label mb-2">{judul}</div>
        <div className="grid grid-cols-4 gap-2 sm:grid-cols-6" role="radiogroup" aria-label={judul}>
          {isi.map((s) => (
            <button
              key={s.id}
              type="button"
              role="radio"
              aria-checked={s.id === nilai}
              disabled={!s.bisaDipesan}
              onClick={() => onPilih(s)}
              aria-label={`${jam(s.jamMulai)}${s.bisaDipesan ? '' : `, ${s.alasan?.toLowerCase() ?? 'tidak tersedia'}`}`}
              className={`num h-10 rounded-[8px] text-[15px] font-bold transition-colors ${
                s.id === nilai
                  ? 'bg-navy text-white'
                  : s.bisaDipesan
                    ? 'bg-white shadow-[inset_0_0_0_1px_#C3CAD6] hover:bg-navy-tipis'
                    : 'bg-batal text-tinta-3 line-through'
              }`}
            >
              {jam(s.jamMulai)}
            </button>
          ))}
        </div>
      </div>
    );
  return (
    <div className="flex flex-col gap-4">
      {grup('Pagi', pagi)}
      {grup('Siang & sore', siang)}
      {!slot.length && <p className="text-[15px] text-tinta-3">Tidak ada jam praktik di tanggal ini.</p>}
    </div>
  );
}

/** Bagian langkah bernomor pada halaman pendaftaran penunjang. */
export function Bagian({ nomor, judul, ket, children }: { nomor: number; judul: string; ket?: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-3" aria-labelledby={`bagian-${nomor}`}>
      <div>
        <h2 id={`bagian-${nomor}`} className="flex items-baseline gap-2 text-[18px] font-extrabold text-navy-900">
          <span className="num text-[14px] font-extrabold text-tinta-3">{nomor}</span>
          {judul}
        </h2>
        {ket && <p className="text-[14px] text-tinta-3">{ket}</p>}
      </div>
      {children}
    </section>
  );
}
