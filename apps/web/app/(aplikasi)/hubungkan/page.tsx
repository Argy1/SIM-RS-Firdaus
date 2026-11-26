'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useState } from 'react';
import { LABEL_HUBUNGAN, type Hubungan } from '@firdaus/shared';
import { api, GalatApi } from '@/lib/api';
import { Halaman } from '@/components/kerangka';
import { Field, Pesan } from '@/components/ui';
import { useSnackbar } from '@/components/penyedia';

const METODE = [
  { nilai: 'NIK', label: 'NIK', bantu: '16 angka di KTP/KK' },
  { nilai: 'NO_RM', label: 'No. rekam medis', bantu: 'Tertulis di kartu berobat Firdaus' },
  { nilai: 'NO_BPJS', label: 'No. BPJS', bantu: '13 angka di kartu JKN' },
] as const;

const HUBUNGAN = Object.entries(LABEL_HUBUNGAN) as [Hubungan, string][];

type Galat = { pesan: string; saran?: string } | null;

function PilihHubungan({ nilai, onUbah }: { nilai: Hubungan; onUbah: (h: Hubungan) => void }) {
  return (
    <fieldset>
      <legend className="mb-2 text-[14px] font-bold text-tinta-2">Pasien ini adalah</legend>
      <div className="flex flex-wrap gap-2">
        {HUBUNGAN.map(([k, l]) => (
          <button key={k} type="button" onClick={() => onUbah(k)} className={`chip ${nilai === k ? 'chip-pilih' : ''}`} aria-pressed={nilai === k}>
            {l}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

function IsiHubungkan() {
  const router = useRouter();
  const sp = useSearchParams();
  const awal = sp.get('awal') === '1';
  const kembali = sp.get('kembali');
  const snackbar = useSnackbar();
  const [mode, setMode] = useState<'lama' | 'baru'>('lama');
  const [galat, setGalat] = useState<Galat>(null);
  const [sibuk, setSibuk] = useState(false);

  const [metode, setMetode] = useState<(typeof METODE)[number]['nilai']>('NIK');
  const [nomor, setNomor] = useState('');
  const [tglLahir, setTglLahir] = useState('');
  const [hubungan, setHubungan] = useState<Hubungan>(awal ? 'DIRI_SENDIRI' : 'ANAK');
  const [baru, setBaru] = useState({ nama: '', nik: '', tempatLahir: '', tglLahir: '', jenisKelamin: 'L', alamat: '', noBpjs: '' });

  function selesai(pesan: string) {
    snackbar({ pesan });
    router.replace(kembali || '/');
  }

  async function kirim(e: React.FormEvent) {
    e.preventDefault();
    setGalat(null);
    setSibuk(true);
    try {
      if (mode === 'lama') {
        const r = await api<{ nama: string; pesan: string }>('/akun/pasien/hubungkan', {
          body: { metode, nomor: nomor.replace(/\s/g, ''), tglLahir, hubungan },
        });
        selesai(`${r.nama} terhubung. ${r.pesan}`);
      } else {
        const r = await api<{ nama: string; pesan: string }>('/akun/pasien/baru', {
          body: {
            nama: baru.nama,
            nik: baru.nik.replace(/\s/g, ''),
            tempatLahir: baru.tempatLahir || undefined,
            tglLahir: baru.tglLahir,
            jenisKelamin: baru.jenisKelamin,
            alamat: baru.alamat,
            noBpjs: baru.noBpjs.replace(/\s/g, '') || undefined,
            hubungan,
          },
        });
        selesai(`${r.nama} tersimpan sebagai pasien baru.`);
      }
    } catch (err) {
      if (err instanceof GalatApi) setGalat({ pesan: err.message, saran: err.detail?.saran as string | undefined });
      else setGalat({ pesan: 'Gagal menyimpan. Coba lagi.' });
    } finally {
      setSibuk(false);
    }
  }

  const m = METODE.find((x) => x.nilai === metode)!;

  return (
    <Halaman judul={awal ? 'Data pasien' : 'Tambah anggota keluarga'} kembali={awal ? undefined : kembali || '/akun'}>
      <div className="flex flex-col gap-6 pt-2">
        <p className="text-[16px] text-tinta-2">
          {awal
            ? 'Satu akun bisa mendaftarkan diri sendiri dan keluarga. Mulai dengan data Anda.'
            : 'Tambahkan pasien yang akan Anda daftarkan, misalnya anak atau orang tua.'}
        </p>

        <div className="grid grid-cols-2 rounded-full bg-white p-1 shadow-[inset_0_0_0_1px_#A9B2C1]" role="tablist">
          {(['lama', 'baru'] as const).map((x) => (
            <button
              key={x}
              role="tab"
              aria-selected={mode === x}
              onClick={() => {
                setMode(x);
                setGalat(null);
              }}
              className={`min-h-11 rounded-full text-[15px] font-bold transition-colors ${mode === x ? 'bg-navy-wadah text-navy-900' : 'text-tinta-2 hover:bg-navy-tipis'}`}
            >
              {x === 'lama' ? 'Pernah berobat di sini' : 'Pasien baru'}
            </button>
          ))}
        </div>

        <form onSubmit={kirim} className="flex flex-col gap-6 rounded-[16px] bg-white p-5 shadow-[0_1px_2px_rgba(15,31,61,.06)] md:p-6">
          <PilihHubungan nilai={hubungan} onUbah={setHubungan} />
          {mode === 'lama' ? (
            <>
              <fieldset>
                <legend className="mb-2 text-[14px] font-bold text-tinta-2">Cari dengan</legend>
                <div className="flex flex-wrap gap-2">
                  {METODE.map((x) => (
                    <button key={x.nilai} type="button" onClick={() => setMetode(x.nilai)} className={`chip ${metode === x.nilai ? 'chip-pilih' : ''}`} aria-pressed={metode === x.nilai}>
                      {x.label}
                    </button>
                  ))}
                </div>
              </fieldset>
              <Field label={m.label} bantu={m.bantu}>
                <input className="kotak num" inputMode="numeric" value={nomor} onChange={(e) => setNomor(e.target.value)} required />
              </Field>
              <Field label="Tanggal lahir pasien" bantu="Untuk memastikan data milik pasien yang benar">
                <input className="kotak num" type="date" value={tglLahir} onChange={(e) => setTglLahir(e.target.value)} required max={new Date().toISOString().slice(0, 10)} />
              </Field>
            </>
          ) : (
            <>
              <Field label="Nama lengkap sesuai KTP/KK">
                <input className="kotak" value={baru.nama} onChange={(e) => setBaru({ ...baru, nama: e.target.value })} required autoComplete="name" />
              </Field>
              <Field label="NIK" bantu="16 angka">
                <input className="kotak num" inputMode="numeric" value={baru.nik} onChange={(e) => setBaru({ ...baru, nik: e.target.value })} required maxLength={20} />
              </Field>
              <div className="grid gap-6 md:grid-cols-2">
                <Field label="Tempat lahir">
                  <input className="kotak" value={baru.tempatLahir} onChange={(e) => setBaru({ ...baru, tempatLahir: e.target.value })} />
                </Field>
                <Field label="Tanggal lahir">
                  <input className="kotak num" type="date" value={baru.tglLahir} onChange={(e) => setBaru({ ...baru, tglLahir: e.target.value })} required max={new Date().toISOString().slice(0, 10)} />
                </Field>
              </div>
              <fieldset>
                <legend className="mb-2 text-[14px] font-bold text-tinta-2">Jenis kelamin</legend>
                <div className="flex gap-2">
                  {[
                    ['L', 'Laki-laki'],
                    ['P', 'Perempuan'],
                  ].map(([k, l]) => (
                    <button key={k} type="button" onClick={() => setBaru({ ...baru, jenisKelamin: k })} className={`chip ${baru.jenisKelamin === k ? 'chip-pilih' : ''}`} aria-pressed={baru.jenisKelamin === k}>
                      {l}
                    </button>
                  ))}
                </div>
              </fieldset>
              <Field label="Alamat">
                <textarea className="kotak" value={baru.alamat} onChange={(e) => setBaru({ ...baru, alamat: e.target.value })} required rows={3} />
              </Field>
              <Field label="No. BPJS (bila ada)" bantu="13 angka, boleh dikosongkan">
                <input className="kotak num" inputMode="numeric" value={baru.noBpjs} onChange={(e) => setBaru({ ...baru, noBpjs: e.target.value })} maxLength={16} />
              </Field>
              <Pesan jenis="info">Bawa KTP/KK asli saat kunjungan pertama. Petugas loket akan mencocokkan data dan membuat nomor rekam medis.</Pesan>
            </>
          )}

          {galat && (
            <Pesan>
              {galat.pesan}
              {galat.saran === 'PASIEN_BARU' && (
                <button type="button" className="mt-1 block font-bold text-navy underline decoration-navy-wadah decoration-2 underline-offset-4" onClick={() => { setMode('baru'); setGalat(null); }}>
                  Daftar sebagai pasien baru
                </button>
              )}
              {galat.saran === 'HUBUNGKAN' && (
                <button type="button" className="mt-1 block font-bold text-navy underline decoration-navy-wadah decoration-2 underline-offset-4" onClick={() => { setMode('lama'); setNomor(baru.nik); setTglLahir(baru.tglLahir); setGalat(null); }}>
                  Hubungkan pasien lama
                </button>
              )}
            </Pesan>
          )}

          <button className="tombol tombol-isi w-full md:w-auto md:self-start" disabled={sibuk}>
            {sibuk ? 'Memeriksa data…' : mode === 'lama' ? 'Cari & hubungkan' : 'Simpan pasien baru'}
          </button>
        </form>
        {awal && (
          <button className="tombol tombol-teks self-center" onClick={() => router.replace('/')}>
            Lewati dulu
          </button>
        )}
      </div>
    </Halaman>
  );
}

export default function HalamanHubungkan() {
  return (
    <Suspense>
      <IsiHubungkan />
    </Suspense>
  );
}
