'use client';

import { use, useCallback, useEffect, useRef, useState } from 'react';
import { Baris } from '@firdaus/ui';
import { api } from '@/lib/api';
import { jamWib, ruangTeks } from '@/lib/format';
import { useRealtime, type PeristiwaAntrean } from '@/lib/realtime';
import { muatSelisih, sekarangServer } from '@/lib/waktu';

type BarisDisplay = {
  sesiId: string;
  poli: string;
  poliKode: string;
  ruang: string;
  dokter: string;
  sedangDipanggil: string | null;
  dipanggilPada: string | null;
  berikutnya: string | null;
};
type Display = { lantai: number; waktu: string; terakhir: BarisDisplay | null; baris: BarisDisplay[] };

/** "PDA-012" → "P D A, 12" agar dibaca jelas oleh suara bahasa Indonesia. */
const ejaNomor = (n: string) => {
  const [huruf, angka] = n.split('-');
  return `${huruf.split('').join(' ')}, ${Number(angka)}`;
};

/** Display TV ruang tunggu per lantai. Publik; diperbarui realtime dan menyuarakan panggilan. */
export default function DisplayTv({ params }: { params: Promise<{ lantai: string }> }) {
  const { lantai } = use(params);
  const [data, setData] = useState<Display | null>(null);
  const [jamKini, setJamKini] = useState('');
  const [suara, setSuara] = useState(false);
  const [kilat, setKilat] = useState(0);
  const suaraRef = useRef(false);
  suaraRef.current = suara;

  const muat = useCallback(async () => {
    try {
      setData(await api<Display>(`/display/lantai/${lantai}`, { publik: true }));
    } catch {
      /* layar tetap menampilkan data terakhir */
    }
  }, [lantai]);

  useEffect(() => {
    muat();
    const t = setInterval(muat, 30_000);
    muatSelisih().then(() => setJamKini(jamWib(sekarangServer())));
    const j = setInterval(() => setJamKini(jamWib(sekarangServer())), 10_000);
    return () => {
      clearInterval(t);
      clearInterval(j);
    };
  }, [muat]);

  useRealtime([`display:lantai-${lantai}`], (d: PeristiwaAntrean) => {
    muat();
    if (!d.panggil) return;
    setKilat((k) => k + 1);
    if (suaraRef.current && 'speechSynthesis' in window) {
      const teks = `Nomor antrean ${ejaNomor(d.panggil.nomor)}, silakan ke ${ruangTeks(d.panggil.ruang)}.`;
      for (let i = 0; i < 2; i++) {
        const u = new SpeechSynthesisUtterance(teks);
        u.lang = 'id-ID';
        u.rate = 0.9;
        window.speechSynthesis.speak(u);
      }
    }
  });

  const t = data?.terakhir;

  return (
    <div className="tv">
      <header className="tv-atas">
        <img src="/logo-firdaus-hospital.png" alt="Firdaus Hospital" className="h-[clamp(32px,4.6vh,60px)] w-auto" />
        <span className="text-[clamp(16px,1.6vw,26px)] font-bold text-rail-teks">Antrean Poliklinik · Lantai {lantai}</span>
        <span className="num text-[clamp(22px,2.4vw,40px)] font-extrabold">{jamKini}</span>
      </header>

      <section key={kilat} className={`tv-kiri ${kilat ? 'tv-kilat' : ''}`} aria-live="assertive">
        <span className="penanda self-start !text-[clamp(14px,1.3vw,22px)]">Sedang dipanggil</span>
        <span className="nomor-tukar">
          <b key={t?.sedangDipanggil ?? 'kosong'} className="nomor tv-nomor">
            {t?.sedangDipanggil ?? '—'}
          </b>
        </span>
        <div className="text-[clamp(22px,2.4vw,44px)] font-bold">{t ? `Ke ${ruangTeks(t.ruang)} · ${t.poli}` : 'Menunggu panggilan pertama'}</div>
        {t && <div className="text-[clamp(16px,1.5vw,28px)] text-[#AFBCD3]">{t.dokter}</div>}
      </section>

      <section className="tv-kanan" aria-label="Antrean per poli">
        <div className="label mb-2 !text-[clamp(12px,1vw,18px)] !text-[#AFBCD3]">Dipanggil · berikutnya</div>
        {data?.baris.map((b) => (
          <Baris key={b.sesiId} label={`${b.poli} · ${b.ruang.replace(/^Ruang\s*/i, '')}`}>
            <span className="num">
              {b.sedangDipanggil ?? '—'}
              <span className="ml-3 text-[.7em] font-semibold text-[#AFBCD3]">{b.berikutnya ?? ''}</span>
            </span>
          </Baris>
        ))}
        {data && !data.baris.length && <p className="text-[clamp(18px,1.6vw,28px)] text-[#AFBCD3]">Belum ada antrean di lantai ini.</p>}
      </section>

      <footer className="tv-berjalan">
        <span>Siapkan kartu BPJS atau KTP saat dipanggil ke ruang periksa.</span>
        <span>Daftar berobat tanpa antre lewat aplikasi Firdaus Care.</span>
        <span>Nomor Anda juga tampil di aplikasi, lengkap dengan perkiraan jam dipanggil.</span>
      </footer>

      {!suara && (
        <button
          type="button"
          className="tombol tombol-tonal fixed bottom-[9vh] right-6 z-10"
          onClick={() => {
            setSuara(true);
            window.speechSynthesis?.speak(new SpeechSynthesisUtterance(''));
          }}
        >
          Aktifkan suara panggilan
        </button>
      )}
    </div>
  );
}
