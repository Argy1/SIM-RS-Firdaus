'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useRef, useState } from 'react';
import { api, GalatApi, simpanSesi } from '@/lib/api';
import { Ikon } from '@/components/ikon';
import { DemoBadge, Field, Karcis, Pesan, Sobek } from '@/components/ui';

type JawabMinta = { terkirimKe: string; berlakuDetik: number; kirimUlangDetik: number; kodeDemo?: string };
type JawabVerifikasi = {
  accessToken: string;
  refreshToken: string;
  akun: { id: string; noHp: string; nama: string | null };
  akunBaru: boolean;
  perluPersetujuan: boolean;
  perluHubungkanPasien: boolean;
};

function tampilHp(no: string) {
  return no.replace(/(\d{4})(\d{4})(\d+)/, '$1 $2 $3');
}

function FormMasuk() {
  const router = useRouter();
  const ke = useSearchParams().get('ke') || '/';
  const [noHp, setNoHp] = useState('');
  const [langkah, setLangkah] = useState<'hp' | 'otp'>('hp');
  const [kode, setKode] = useState('');
  const [info, setInfo] = useState<JawabMinta | null>(null);
  const [galat, setGalat] = useState<string | null>(null);
  const [sibuk, setSibuk] = useState(false);
  const [hitung, setHitung] = useState(0);
  const inputOtp = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (hitung <= 0) return;
    const t = setTimeout(() => setHitung((h) => h - 1), 1000);
    return () => clearTimeout(t);
  }, [hitung]);

  async function minta(e?: React.FormEvent) {
    e?.preventDefault();
    setGalat(null);
    setSibuk(true);
    try {
      const r = await api<JawabMinta>('/auth/otp/minta', { body: { noHp }, publik: true });
      setInfo(r);
      setLangkah('otp');
      setKode('');
      setHitung(r.kirimUlangDetik);
      setTimeout(() => inputOtp.current?.focus(), 50);
    } catch (err) {
      setGalat(err instanceof GalatApi ? err.message : 'Gagal mengirim kode.');
      if (err instanceof GalatApi && err.detail?.tungguDetik) {
        setLangkah('otp');
        setHitung(Number(err.detail.tungguDetik));
      }
    } finally {
      setSibuk(false);
    }
  }

  async function verifikasi(e: React.FormEvent) {
    e.preventDefault();
    setGalat(null);
    setSibuk(true);
    try {
      const r = await api<JawabVerifikasi>('/auth/otp/verifikasi', {
        body: { noHp, kode, perangkat: 'Web pasien' },
        publik: true,
      });
      simpanSesi({ accessToken: r.accessToken, refreshToken: r.refreshToken, akunId: r.akun.id, noHp: r.akun.noHp });
      if (r.perluPersetujuan) router.replace(`/persetujuan?ke=${encodeURIComponent(r.perluHubungkanPasien ? '/hubungkan?awal=1' : ke)}`);
      else if (r.perluHubungkanPasien) router.replace('/hubungkan?awal=1');
      else router.replace(ke);
    } catch (err) {
      setGalat(err instanceof GalatApi ? err.message : 'Gagal masuk.');
    } finally {
      setSibuk(false);
    }
  }

  return (
    <div className="min-h-dvh bg-meja md:grid md:grid-cols-[1fr_minmax(420px,520px)]">
      {/* Sisi navy (laptop) */}
      <aside className="hidden flex-col justify-between bg-navy-900 p-12 text-white md:flex">
        <img src="/logo-firdaus-hospital.png" alt="Firdaus Hospital" className="h-10 w-auto self-start" />
        <div className="max-w-[30ch]">
          <p className="text-[44px] font-extrabold leading-[1.05] tracking-[-.03em]">Ambil karcis antrean dari rumah.</p>
          <p className="mt-4 text-[18px] text-[#C9D3E6]">Pilih dokter, lihat sisa kuota, dan pantau giliran Anda tanpa antre di loket.</p>
        </div>
        <p className="text-[14px] text-[#AFBCD3]">Firdaus Hospital · Jl. Siak Blok J5/14, Sukapura, Jakarta Utara</p>
      </aside>

      <main className="mx-auto flex w-full max-w-[480px] flex-col px-5 pb-10 pt-6 md:justify-center">
        <div className="mb-8 flex items-center justify-between">
          <span className="flex items-center gap-3">
            <span className="block h-9 w-9 overflow-hidden">
              <img src="/logo-firdaus-hospital.png" alt="" className="h-9 w-auto max-w-none" />
            </span>
            <span className="text-[20px] font-extrabold tracking-[-.01em] text-navy-900">Firdaus Care</span>
          </span>
          <DemoBadge />
        </div>

        <Karcis className="!px-6 !pb-8 !pt-7">
          <div className="kop text-center">Masuk Firdaus Care</div>
          {langkah === 'hp' ? (
            <form onSubmit={minta} className="mt-6 flex flex-col gap-5">
              <p className="text-[16px] text-tinta-2">Masukkan nomor HP yang aktif di WhatsApp. Kami kirim kode masuk 6 angka.</p>
              <Field label="Nomor HP" bantu="Contoh: 0812 3456 7890" galat={galat}>
                <input
                  className="kotak num"
                  inputMode="tel"
                  autoComplete="tel"
                  value={noHp}
                  onChange={(e) => setNoHp(e.target.value)}
                  placeholder="08xx xxxx xxxx"
                  required
                  autoFocus
                />
              </Field>
              <button className="tombol tombol-isi w-full" disabled={sibuk || noHp.replace(/\D/g, '').length < 10}>
                {sibuk ? 'Mengirim kode…' : 'Kirim kode lewat WhatsApp'}
              </button>
            </form>
          ) : (
            <form onSubmit={verifikasi} className="mt-6 flex flex-col gap-5">
              <p className="text-[16px] text-tinta-2">
                Kode dikirim ke WhatsApp <b className="num text-tinta">{tampilHp(info?.terkirimKe ?? noHp)}</b>.{' '}
                <button type="button" className="font-bold text-navy underline decoration-navy-wadah decoration-2 underline-offset-4" onClick={() => setLangkah('hp')}>
                  Ganti nomor
                </button>
              </p>
              <Field label="Kode 6 angka" galat={galat}>
                <input
                  ref={inputOtp}
                  className="kotak num text-[24px] font-extrabold tracking-[.4em]"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={6}
                  value={kode}
                  onChange={(e) => setKode(e.target.value.replace(/\D/g, ''))}
                  required
                />
              </Field>
              {info?.kodeDemo && (
                <div className="flex items-center justify-between gap-3 rounded-[12px] bg-demo/60 px-4 py-3 text-[15px] text-demo-teks">
                  <span>
                    Mode demo: kode Anda <b className="num">{info.kodeDemo}</b>
                  </span>
                  <button type="button" className="tombol tombol-teks !min-h-10 !text-demo-teks" onClick={() => setKode(info.kodeDemo!)}>
                    Isi otomatis
                  </button>
                </div>
              )}
              <button className="tombol tombol-isi w-full" disabled={sibuk || kode.length !== 6}>
                {sibuk ? 'Memeriksa…' : 'Masuk'}
              </button>
              <button type="button" className="tombol tombol-teks self-center" disabled={hitung > 0 || sibuk} onClick={() => minta()}>
                {hitung > 0 ? `Kirim ulang dalam ${hitung} detik` : 'Kirim ulang kode'}
              </button>
            </form>
          )}
          <Sobek className="-mx-6 mt-7" />
          <p className="mt-4 flex gap-2 text-[14px] text-tinta-3">
            <Ikon nama="perisai" className="mt-0.5 h-5 w-5 flex-none" />
            Data Anda dilindungi sesuai UU Pelindungan Data Pribadi. Jangan berikan kode kepada siapa pun.
          </p>
        </Karcis>

        <div className="mt-6">
          <Pesan jenis="info">
            Gawat darurat? Langsung ke <b>IGD 24 jam</b> atau telepon{' '}
            <a className="num font-bold text-navy" href="tel:0881024810345">
              0881-0248-10345
            </a>
            .
          </Pesan>
        </div>
      </main>
    </div>
  );
}

export default function HalamanMasuk() {
  return (
    <Suspense>
      <FormMasuk />
    </Suspense>
  );
}
