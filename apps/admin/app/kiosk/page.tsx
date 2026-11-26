'use client';

import { useCallback, useEffect, useRef, useState, type Dispatch, type SetStateAction } from 'react';
import { Baris, DemoBadge, Ikon, Karcis, Pesan, Sobek } from '@firdaus/ui';
import { api, GalatApi, pesanGalat } from '@/lib/api';
import { jam, jamWib, ruangTeks, tanggalPanjang } from '@/lib/format';
import { muatSelisih, sekarangServer } from '@/lib/waktu';

type Cari = {
  kodeBooking: string;
  nama: string;
  noRm: string | null;
  tglLahir: string;
  poli: string;
  dokter: string;
  tanggal: string;
  jamPraktik: string;
  penjamin: string;
  status: string;
  nomorAntrean: string | null;
  bisaCheckIn: boolean;
  kodeAlasan: string | null;
  alasan: string | null;
  checkInMulai: string;
};
type Berhasil = {
  kodeBooking: string;
  nama: string;
  nomorAntrean: string;
  poli: string;
  dokter: string;
  ruang: string;
  lantai: number;
  diDepan: number;
  estimasiJam: string | null;
  noSep: string | null;
  perluVerifikasiLoket: boolean;
};
type Layar = { jenis: 'siaga' } | { jenis: 'ketik'; galat?: string } | { jenis: 'konfirmasi'; data: Cari } | { jenis: 'tolak'; data: Cari } | { jenis: 'berhasil'; data: Berhasil };

const HURUF = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'.split('');
const PANJANG_KODE = 6;
const BATAS_DIAM_MS = 45_000;

const JUDUL_TOLAK: Record<string, string> = {
  BELUM_DIBUKA: 'Check-in belum dibuka',
  BUKAN_HARI_INI: 'Jadwal Anda bukan hari ini',
  SESI_BERAKHIR: 'Sesi praktik sudah berakhir',
  SUDAH_CHECKIN: 'Anda sudah check-in',
  BELUM_BAYAR: 'Pembayaran belum selesai',
  TIDAK_AKTIF: 'Booking sudah tidak aktif',
};

/** Mesin check-in di lobi (layar tegak). Publik: tidak perlu login petugas. */
export default function Kiosk() {
  const [layar, setLayar] = useState<Layar>({ jenis: 'siaga' });
  const [kode, setKode] = useState('');
  const [proses, setProses] = useState(false);
  const [jamKini, setJamKini] = useState<string>('');
  const diam = useRef<ReturnType<typeof setTimeout>>(undefined);

  const kembali = useCallback(() => {
    setLayar({ jenis: 'siaga' });
    setKode('');
    setProses(false);
  }, []);

  // Jam di kepala layar mengikuti jam server (bisa jam demo).
  useEffect(() => {
    muatSelisih().then(() => setJamKini(jamWib(sekarangServer())));
    const t = setInterval(() => setJamKini(jamWib(sekarangServer())), 15_000);
    return () => clearInterval(t);
  }, []);

  // Kembali ke layar siaga bila kiosk dibiarkan.
  useEffect(() => {
    clearTimeout(diam.current);
    if (layar.jenis === 'siaga' || layar.jenis === 'berhasil') return;
    const reset = () => {
      clearTimeout(diam.current);
      diam.current = setTimeout(kembali, BATAS_DIAM_MS);
    };
    reset();
    window.addEventListener('pointerdown', reset);
    return () => {
      clearTimeout(diam.current);
      window.removeEventListener('pointerdown', reset);
    };
  }, [layar, kembali]);

  const cari = useCallback(async (kodeLengkap: string) => {
    setProses(true);
    try {
      const data = await api<Cari>('/kiosk/cari', { body: { kode: kodeLengkap }, publik: true });
      if (data.bisaCheckIn) setLayar({ jenis: 'konfirmasi', data });
      else {
        setLayar({ jenis: 'tolak', data });
        // Percobaan check-in tetap dicatat agar muncul di daftar tugas loket admisi.
        if (data.kodeAlasan !== 'SUDAH_CHECKIN') api('/kiosk/check-in', { body: { kode: data.kodeBooking }, publik: true }).catch(() => {});
      }
    } catch (e) {
      setLayar({
        jenis: 'ketik',
        galat: e instanceof GalatApi && e.kode === 'KODE_TIDAK_DIKENAL' ? `Kode ${kodeLengkap} tidak ditemukan. Periksa lagi kode di karcis Anda.` : pesanGalat(e),
      });
    } finally {
      setProses(false);
    }
  }, []);

  async function checkIn(data: Cari) {
    setProses(true);
    try {
      const hasil = await api<Berhasil>('/kiosk/check-in', { body: { kode: data.kodeBooking }, publik: true });
      setLayar({ jenis: 'berhasil', data: hasil });
    } catch (e) {
      if (e instanceof GalatApi && e.kode.startsWith('CHECKIN_')) setLayar({ jenis: 'tolak', data: { ...data, kodeAlasan: e.kode.slice(8), alasan: e.message } });
      else setLayar({ jenis: 'ketik', galat: pesanGalat(e) });
    } finally {
      setProses(false);
    }
  }

  return (
    <div className="kiosk-layar">
      <header className="kiosk-kepala">
        <img src="/logo-firdaus-hospital.png" alt="Firdaus Hospital" />
        <div className="flex items-center gap-4">
          <DemoBadge />
          <span className="num text-[26px] font-extrabold" aria-label={`Pukul ${jamKini}`}>
            {jamKini}
          </span>
        </div>
      </header>

      <main className="kiosk-isi">
        {layar.jenis === 'siaga' && <Siaga onKetik={() => setLayar({ jenis: 'ketik' })} onPindai={cari} />}
        {layar.jenis === 'ketik' && (
          <Ketik
            kode={kode}
            setKode={setKode}
            galat={layar.galat}
            proses={proses}
            onCari={() => cari(`FC-${kode}`)}
            onBatal={kembali}
          />
        )}
        {layar.jenis === 'konfirmasi' && <Konfirmasi data={layar.data} proses={proses} onYa={() => checkIn(layar.data)} onBukan={kembali} />}
        {layar.jenis === 'tolak' && <Tolak data={layar.data} onSelesai={kembali} />}
        {layar.jenis === 'berhasil' && <Sukses data={layar.data} onSelesai={kembali} />}
      </main>
    </div>
  );
}

function Siaga({ onKetik, onPindai }: { onKetik: () => void; onPindai: (kode: string) => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const [kamera, setKamera] = useState<'mati' | 'aktif' | 'tidak-ada'>('mati');

  // Pemindai QR memakai BarcodeDetector bawaan browser bila tersedia (Chrome/Edge di Android & ChromeOS).
  useEffect(() => {
    const Detektor = (window as unknown as { BarcodeDetector?: new (o: { formats: string[] }) => { detect: (v: HTMLVideoElement) => Promise<{ rawValue: string }[]> } })
      .BarcodeDetector;
    if (!Detektor || !navigator.mediaDevices?.getUserMedia) {
      setKamera('tidak-ada');
      return;
    }
    let aliran: MediaStream | null = null;
    let berhenti = false;
    let timer: ReturnType<typeof setTimeout>;
    (async () => {
      try {
        aliran = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' } });
        if (berhenti || !video.current) return;
        video.current.srcObject = aliran;
        await video.current.play();
        setKamera('aktif');
        const detektor = new Detektor({ formats: ['qr_code'] });
        const pindai = async () => {
          if (berhenti || !video.current) return;
          try {
            const hasil = await detektor.detect(video.current);
            const teks = hasil[0]?.rawValue?.trim().toUpperCase();
            if (teks && /^FC-[A-Z0-9]{6}$/.test(teks)) {
              onPindai(teks);
              return;
            }
          } catch {
            /* bingkai belum siap */
          }
          timer = setTimeout(pindai, 350);
        };
        pindai();
      } catch {
        setKamera('tidak-ada');
      }
    })();
    return () => {
      berhenti = true;
      clearTimeout(timer);
      aliran?.getTracks().forEach((t) => t.stop());
    };
  }, [onPindai]);

  return (
    <div className="flex flex-1 flex-col gap-8 text-center">
      <div className="my-auto flex flex-col gap-10">
      <div>
        <h1 className="kiosk-judul">Check-in di sini</h1>
        <p className="kiosk-sub mt-3">
          {kamera === 'tidak-ada' ? 'Ketik kode booking di karcis Firdaus Care Anda.' : 'Tunjukkan QR di karcis Firdaus Care Anda ke kamera di atas layar.'}
        </p>
      </div>
      {kamera !== 'tidak-ada' && (
        <div className="bingkai-qr">
          <span className="kamera">
            <video ref={video} muted playsInline className={kamera === 'aktif' ? '' : 'hidden'} aria-label="Pratinjau kamera pemindai QR" />
            {kamera === 'mati' && 'Menyalakan kamera…'}
          </span>
          <span className="garis-pindai" aria-hidden="true" />
        </div>
      )}
      <button type="button" className={`tombol ${kamera === 'tidak-ada' ? 'tombol-isi' : 'tombol-garis'} tombol-kiosk mx-auto`} onClick={onKetik}>
        <Ikon nama="keyboard" />
        Ketik kode booking
      </button>
      </div>
      <p className="text-[18px] text-tinta-3">Belum daftar? Silakan ke loket admisi di sebelah kanan.</p>
    </div>
  );
}

function Ketik({
  kode,
  setKode,
  galat,
  proses,
  onCari,
  onBatal,
}: {
  kode: string;
  setKode: Dispatch<SetStateAction<string>>;
  galat?: string;
  proses: boolean;
  onCari: () => void;
  onBatal: () => void;
}) {
  // Pembaruan fungsional: ketukan cepat beruntun tidak saling menimpa.
  const tambah = (h: string) => setKode((k) => (k + h).slice(0, PANJANG_KODE));
  const hapus = () => setKode((k) => k.slice(0, -1));

  // Keyboard fisik juga diterima (untuk uji di PC).
  useEffect(() => {
    const tekan = (e: KeyboardEvent) => {
      const k = e.key.toUpperCase();
      if (HURUF.includes(k)) tambah(k);
      else if (e.key === 'Backspace') hapus();
      else if (e.key === 'Enter' && kode.length === PANJANG_KODE) onCari();
    };
    window.addEventListener('keydown', tekan);
    return () => window.removeEventListener('keydown', tekan);
  }, [kode, setKode, onCari]);

  return (
    <div className="flex flex-1 flex-col gap-6">
      <div className="text-center">
        <h1 className="kiosk-judul">Ketik kode booking</h1>
        <p className="kiosk-sub mt-2">Kode ada di karcis, di bawah QR. Contoh: FC-7K3PQX</p>
      </div>
      <div className="kotak-kode" aria-label={`Kode booking FC-${kode}`} aria-live="polite">
        <span className="pisah">FC-</span>
        {Array.from({ length: PANJANG_KODE }, (_, i) => (
          <span key={i} className={i === kode.length ? 'aktif' : ''}>
            {kode[i] ?? ''}
          </span>
        ))}
      </div>
      {galat && <Pesan>{galat}</Pesan>}
      <div className="papan-tik" role="group" aria-label="Papan ketik">
        {HURUF.map((h) => (
          <button key={h} type="button" onClick={() => tambah(h)} disabled={proses}>
            {h}
          </button>
        ))}
        <button type="button" className="fungsi col-span-2" onClick={() => setKode('')} disabled={proses || !kode}>
          Kosongkan
        </button>
        <button type="button" className="fungsi col-span-2" onClick={hapus} disabled={proses || !kode} aria-label="Hapus satu huruf">
          <span className="inline-flex items-center gap-2">
            <Ikon nama="hapus" className="h-6 w-6" />
            Hapus
          </span>
        </button>
        <span className="col-span-2" />
      </div>
      <div className="mt-auto grid gap-3">
        <button type="button" className="tombol tombol-isi tombol-kiosk" disabled={kode.length !== PANJANG_KODE || proses} onClick={onCari}>
          {proses ? 'Mencari…' : 'Cari booking saya'}
        </button>
        <button type="button" className="tombol tombol-teks !min-h-14 !text-[18px]" onClick={onBatal}>
          Kembali
        </button>
      </div>
    </div>
  );
}

function Konfirmasi({ data, proses, onYa, onBukan }: { data: Cari; proses: boolean; onYa: () => void; onBukan: () => void }) {
  return (
    <div className="flex flex-1 flex-col gap-6">
      <h1 className="kiosk-judul">Apakah ini Anda?</h1>
      <Karcis className="!px-7 !pb-8 !pt-6">
        <div className="kop">Booking {data.kodeBooking}</div>
        <div className="mt-3 text-[32px] font-extrabold leading-tight">{data.nama}</div>
        <div className="text-[18px] text-tinta-2">
          {data.noRm ? `RM ${data.noRm} · ` : ''}lahir {data.tglLahir}
        </div>
        <Sobek className="-mx-7 mb-3 mt-4" />
        <Baris label="Poli" className="!text-[20px]">{data.poli}</Baris>
        <Baris label="Dokter" className="!text-[20px]">{data.dokter.replace(/,.*$/, '')}</Baris>
        <Baris label="Jadwal" className="!text-[20px]">
          <span className="num">Hari ini · {data.jamPraktik}</span>
        </Baris>
        <Baris label="Penjamin" className="!text-[20px]">{data.penjamin}</Baris>
      </Karcis>
      {data.penjamin.startsWith('BPJS') && <p className="m-0 text-center text-[18px] text-tinta-2">SEP BPJS dibuat otomatis saat Anda menekan tombol di bawah.</p>}
      <div className="mt-auto grid gap-3">
        <button type="button" className="tombol tombol-isi tombol-kiosk" onClick={onYa} disabled={proses}>
          {proses ? 'Memproses check-in…' : 'Check-in sekarang'}
        </button>
        <button type="button" className="tombol tombol-teks !min-h-14 !text-[18px]" onClick={onBukan} disabled={proses}>
          Bukan saya, kembali
        </button>
      </div>
    </div>
  );
}

function Tolak({ data, onSelesai }: { data: Cari; onSelesai: () => void }) {
  const kode = data.kodeAlasan ?? '';
  return (
    <div className="flex flex-1 flex-col gap-6">
      <h1 className="kiosk-judul">{JUDUL_TOLAK[kode] ?? 'Check-in belum bisa'}</h1>
      <Karcis className="!px-7 !pb-8 !pt-6">
        <div className="kop">Booking {data.kodeBooking}</div>
        <div className="mt-2 text-[22px] font-extrabold">{data.nama}</div>
        <Sobek className="-mx-7 my-3" />
        <Baris label="Jadwal" className="!text-[20px]">
          <span className="num">
            {kode === 'BUKAN_HARI_INI' ? tanggalPanjang(data.tanggal) : 'Hari ini'} · {data.jamPraktik}
          </span>
        </Baris>
        {kode === 'BELUM_DIBUKA' && (
          <>
            <Baris label="Check-in mulai" className="!text-[20px]">
              <span className="num">{jam(data.checkInMulai)}</span>
            </Baris>
            <Baris label="Sekarang" className="!text-[20px]">
              <span className="num">{jamWib(sekarangServer())}</span>
            </Baris>
          </>
        )}
        {kode === 'SUDAH_CHECKIN' && data.nomorAntrean && (
          <Baris label="Nomor antrean" className="!text-[20px]">
            <span className="num">{data.nomorAntrean}</span>
          </Baris>
        )}
      </Karcis>
      <p className="kiosk-sub">
        {data.alasan}{' '}
        {kode === 'SUDAH_CHECKIN' ? 'Nomor Anda akan tampil di TV ruang tunggu.' : 'Bila butuh bantuan, petugas loket admisi siap membantu.'}
      </p>
      <button type="button" className="tombol tombol-isi tombol-kiosk mt-auto" onClick={onSelesai}>
        Selesai
      </button>
    </div>
  );
}

function Sukses({ data, onSelesai }: { data: Berhasil; onSelesai: () => void }) {
  const [sisa, setSisa] = useState(12);
  useEffect(() => {
    const t = setInterval(() => setSisa((s) => s - 1), 1000);
    return () => clearInterval(t);
  }, []);
  useEffect(() => {
    if (sisa <= 0) onSelesai();
  }, [sisa, onSelesai]);

  return (
    <div className="flex flex-1 flex-col gap-6">
      <h1 className="kiosk-judul">Check-in berhasil, {data.nama.split(' ')[0]}</h1>
      <div className="mencetak overflow-hidden pb-4">
        <div className="gerak-cetak">
          <Karcis className="!px-7 !pb-8 !pt-6">
            <div className="kop text-center">Firdaus Hospital</div>
            <div className="label mt-4 text-center">Nomor antrean</div>
            <div className="nomor my-2 text-center text-[clamp(64px,10vw,96px)]">{data.nomorAntrean}</div>
            <div className="text-center text-[22px] font-extrabold">
              Ke {ruangTeks(data.ruang)} · Lantai {data.lantai}
            </div>
            <div className="text-center text-[18px] text-tinta-2">
              {data.poli} · {data.dokter.replace(/,.*$/, '')}
            </div>
            <Sobek className="-mx-7 mb-3 mt-5" />
            <Baris label="Di depan Anda" className="!text-[20px]">
              {data.diDepan} pasien
            </Baris>
            {data.estimasiJam && (
              <Baris label="Perkiraan dipanggil" className="!text-[20px]">
                <span className="num">± {jam(data.estimasiJam)}</span>
              </Baris>
            )}
            {data.noSep && (
              <Baris label="No. SEP" className="!text-[20px]">
                <span className="num">…{data.noSep.slice(-10)}</span>
              </Baris>
            )}
          </Karcis>
        </div>
      </div>
      {data.perluVerifikasiLoket && (
        <Pesan jenis="info">
          <b>Mampir ke loket admisi sebentar.</b> Data Anda perlu dicocokkan dengan KTP sebelum diperiksa.
        </Pesan>
      )}
      <p className="m-0 text-center text-[18px] text-tinta-2">
        Nomor ini juga tampil di aplikasi Firdaus Care Anda. Layar kembali dalam <b className="num">{Math.max(0, sisa)}</b> detik.
      </p>
      <button type="button" className="tombol tombol-garis tombol-kiosk mt-auto" onClick={onSelesai}>
        Selesai
      </button>
    </div>
  );
}
