'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Jejak } from '@firdaus/ui/jejak';
import { api, GalatApi } from '@/lib/api';
import { hariIniWib, jam, jamWib, rupiah } from '@/lib/format';
import type { Booking } from '@/lib/tipe';
import { muatSelisih, sekarangServer } from '@/lib/waktu';
import { Ikon } from './ikon';
import { KodeQr } from './qr';
import { Baris, Pesan, Sobek } from './ui';

const LABEL_METODE: Record<string, string> = { QRIS: 'QRIS', VA_BCA: 'Virtual account BCA', VA_MANDIRI: 'Virtual account Mandiri', VA_BNI: 'Virtual account BNI', VA_BRI: 'Virtual account BRI' };

/** Persiapan yang harus diingat pasien (puasa, bawa berkas). */
export function persiapanDari(b: Booking) {
  const p = b.penunjang;
  if (!p) return null;
  if (p.paketMcu?.persiapan) return p.paketMcu.persiapan;
  const puasa = Math.max(0, ...p.item.map((i) => i.puasaJam ?? 0));
  const lain = p.item.map((i) => i.persiapan).filter(Boolean) as string[];
  if (puasa) return `Puasa ${puasa} jam sebelum pemeriksaan, boleh minum air putih.${lain.length ? ` ${lain[0]}` : ''}`;
  return lain[0] ?? null;
}

/** Isi karcis untuk layanan penunjang (lab, radiologi, MCU, HD, rehab). */
export function IsiKarcisPenunjang({ b, capBaru, dicoret }: { b: Booking; capBaru: string[]; dicoret: boolean }) {
  const p = b.penunjang!;
  const aktif = ['MENUNGGU_BAYAR', 'TERJADWAL', 'CHECK_IN', 'DIPANGGIL', 'DILAYANI'].includes(b.status);
  return (
    <>
      <div className="kop text-center">Firdaus Hospital · {p.unit.nama.replace(/^Radiologi · /, 'Radiologi ')}</div>
      <div className="mt-1 text-center text-[14px] text-tinta-3">{b.tanggalTeks}</div>
      <div className="label mt-4 text-center">Nomor antrean</div>
      <div className={`nomor mt-2 text-center text-[52px] ${dicoret ? '!text-tinta-3 line-through decoration-[3px]' : ''}`}>{b.nomorAntrean}</div>
      <div className="mt-2 text-center text-[17px] font-bold leading-snug">{b.hasil?.judul ?? p.nama}</div>
      <div className="text-center text-[15px] text-tinta-2">{p.unit.lokasi}</div>
      <Sobek className="-mx-6 mb-4 mt-6" />
      {aktif && b.status !== 'MENUNGGU_BAYAR' && (
        <div className="mb-4 flex items-center gap-4">
          <KodeQr isi={b.kodeBooking} ukuran={96} />
          <div>
            <div className="label">Kode booking</div>
            <div className="nomor mt-1 text-[22px]">{b.kodeBooking}</div>
            <div className="mt-1 text-[14px] leading-snug text-tinta-2">Tunjukkan ke petugas {p.unit.nama.replace(/^Radiologi · /, 'radiologi ').toLowerCase()}</div>
          </div>
        </div>
      )}
      <Baris label="Pasien">{b.pasien.nama}</Baris>
      <Baris label={p.tanpaSlotJam ? 'Datang' : 'Jam'}>
        <span className="num">{p.tanpaSlotJam ? p.jamBuka.split('–').map(jam).join('–') : jam(p.jam ?? '')}</span>
      </Baris>
      {p.terapi && (
        <Baris label="Sesi">
          <span className="num">
            {p.terapi.sesiKe} dari {p.terapi.jumlahSesi}
          </span>
        </Baris>
      )}
      {b.totalBiaya ? (
        <Baris label={b.pembayaran?.status === 'BERHASIL' ? 'Lunas' : 'Biaya'}>
          <span className="num">{rupiah(b.totalBiaya)}</span>
        </Baris>
      ) : null}
      <Baris label="Penjamin">{b.penjamin.nama}</Baris>
      {b.jejak && b.status !== 'DIBATALKAN' && b.status !== 'KEDALUWARSA' && b.status !== 'MENUNGGU_BAYAR' && (
        <>
          <Sobek className="-mx-6 mb-2 mt-5" />
          <div className="label mb-1">Jejak hasil</div>
          <Jejak langkah={b.jejak} hariIni={hariIniWib()} baru={capBaru} />
        </>
      )}
    </>
  );
}

/** Panel kanan: bayar (MCU), konfirmasi HD, hasil, persiapan. */
export function PanelPenunjang({ b, perbarui }: { b: Booking; perbarui: (b: Booking) => void }) {
  const persiapan = persiapanDari(b);
  const aktif = ['TERJADWAL', 'CHECK_IN'].includes(b.status);
  return (
    <>
      {b.status === 'MENUNGGU_BAYAR' && b.pembayaran && <PanelBayar b={b} perbarui={perbarui} />}
      {b.hasilId && (
        <Link href={`/hasil/${b.hasilId}`} className="tombol tombol-isi">
          <Ikon nama="dok" />
          Lihat hasil {b.hasil?.nomor}
        </Link>
      )}
      {!b.hasilId && b.hasil?.status === 'DRAF' && (
        <Pesan jenis="info">Hasil sudah diunggah dan sedang diperiksa dokter. Anda dikabari lewat WhatsApp begitu hasil terbit.</Pesan>
      )}
      {persiapan && aktif && (
        <div className="rounded-[16px] bg-white p-5 shadow-[0_1px_2px_rgba(15,31,61,.06)]">
          <h2 className="mb-1 text-[16px] font-bold text-navy-900">Persiapan</h2>
          <p className="text-[15px] text-tinta-2">{persiapan}</p>
        </div>
      )}
      {b.jenis === 'HD' && b.status === 'TERJADWAL' && <KonfirmasiHd b={b} perbarui={perbarui} />}
    </>
  );
}

function KonfirmasiHd({ b, perbarui }: { b: Booking; perbarui: (b: Booking) => void }) {
  const [sibuk, setSibuk] = useState(false);
  if (b.penunjang?.dikonfirmasiPada) return <Pesan jenis="info">Anda sudah mengonfirmasi hadir. Datang 30 menit sebelum shift.</Pesan>;
  return (
    <button
      className="tombol tombol-isi"
      disabled={sibuk}
      onClick={async () => {
        setSibuk(true);
        await api(`/booking/${b.kodeBooking}/konfirmasi-hadir`, { body: {} }).catch(() => {});
        perbarui(await api<Booking>(`/booking/${b.kodeBooking}`));
        setSibuk(false);
      }}
    >
      Saya hadir {b.hari}
    </button>
  );
}

function PanelBayar({ b, perbarui }: { b: Booking; perbarui: (b: Booking) => void }) {
  const bayar = b.pembayaran!;
  const [metode, setMetode] = useState(bayar.metode ?? 'QRIS');
  const [sibuk, setSibuk] = useState(false);
  const [galat, setGalat] = useState<string | null>(null);
  const [sisa, setSisa] = useState<number | null>(null);

  useEffect(() => {
    let aktif = true;
    const hitung = () => aktif && setSisa(Math.max(0, Math.floor((new Date(bayar.kedaluwarsaPada).getTime() - sekarangServer().getTime()) / 1000)));
    muatSelisih().then(hitung);
    const t = setInterval(hitung, 1000);
    return () => {
      aktif = false;
      clearInterval(t);
    };
  }, [bayar.kedaluwarsaPada]);

  async function jalankan(jalur: string, body: unknown) {
    setSibuk(true);
    setGalat(null);
    try {
      perbarui(await api<Booking>(jalur, { body }));
    } catch (e) {
      setGalat(e instanceof GalatApi ? e.message : 'Gagal memproses pembayaran.');
    } finally {
      setSibuk(false);
    }
  }

  const menit = sisa === null ? '--' : String(Math.floor(sisa / 60)).padStart(2, '0');
  const detik = sisa === null ? '--' : String(sisa % 60).padStart(2, '0');
  return (
    <div className="flex flex-col gap-4">
      <div className="karcis-bayang">
        <div className="karcis !px-6 !pb-7 !pt-6 text-center">
          <div className="kop">Bayar {b.penunjang?.nama}</div>
          <div className="nomor mt-3 text-[36px]">{rupiah(bayar.jumlah)}</div>
          <div className="mt-1 text-[14px] text-tinta-2">
            Bayar sebelum <b className="num text-tinta">{jamWib(bayar.kedaluwarsaPada)}</b> · sisa{' '}
            <b className="num text-tinta" aria-live="off">
              {menit}:{detik}
            </b>
          </div>
          {bayar.kodeBayar ? (
            bayar.metode === 'QRIS' ? (
              <div className="mt-4 flex flex-col items-center gap-2">
                <KodeQr isi={bayar.kodeBayar} ukuran={176} />
                <span className="text-[13px] text-tinta-3">QRIS simulasi · semua aplikasi bank &amp; dompet digital</span>
              </div>
            ) : (
              <div className="mt-4 text-left">
                <Baris label={LABEL_METODE[bayar.metode ?? ''] ?? 'Nomor VA'}>
                  <span className="num">{bayar.kodeBayar.replace(/(\d{4})(?=\d)/g, '$1 ')}</span>
                </Baris>
              </div>
            )
          ) : (
            <fieldset className="mt-5 flex flex-col gap-1 text-left">
              <legend className="mb-2 text-[14px] font-bold text-tinta-2">Metode pembayaran</legend>
              {Object.entries(LABEL_METODE).map(([k, v]) => (
                <label key={k} className="flex min-h-12 cursor-pointer items-center gap-3 rounded-[12px] px-2 text-[16px] hover:bg-navy-tipis">
                  <input type="radio" name="metode" className="h-5 w-5 accent-navy" checked={metode === k} onChange={() => setMetode(k)} />
                  {v}
                </label>
              ))}
            </fieldset>
          )}
        </div>
      </div>
      {galat && <Pesan>{galat}</Pesan>}
      {bayar.kodeBayar ? (
        <button className="tombol tombol-tonal" disabled={sibuk || sisa === 0} onClick={() => jalankan(`/booking/${b.kodeBooking}/bayar/simulasi-lunas`, {})}>
          {sibuk ? 'Memeriksa pembayaran…' : 'Saya sudah membayar'}
        </button>
      ) : (
        <button className="tombol tombol-isi" disabled={sibuk || sisa === 0} onClick={() => jalankan(`/booking/${b.kodeBooking}/bayar`, { metode })}>
          {sibuk ? 'Membuat tagihan…' : `Bayar dengan ${LABEL_METODE[metode]}`}
        </button>
      )}
      <p className="text-[13px] text-tinta-3">Mode demo: pembayaran disimulasikan. Tanpa pembayaran dalam 30 menit, kuota dilepas untuk pasien lain.</p>
    </div>
  );
}
