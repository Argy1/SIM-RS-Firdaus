'use client';

import Link from 'next/link';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { api, GalatApi } from '@/lib/api';
import type { Booking } from '@/lib/tipe';
import { hariIniWib, jam, jamWib } from '@/lib/format';
import { Halaman } from '@/components/kerangka';
import { Ikon } from '@/components/ikon';
import { KodeQr } from '@/components/qr';
import { Baris, Memuat, Pesan, Sobek, StatusChip } from '@/components/ui';
import { useSnackbar } from '@/components/penyedia';
import { IsiKarcisPenunjang, PanelPenunjang } from '@/components/karcis-penunjang';
import { useKarcisLive } from '@/lib/realtime';

const ALASAN_BATAL = ['Sudah sembuh / tidak jadi berobat', 'Ada keperluan mendadak', 'Ingin pindah ke dokter lain', 'Salah memilih jadwal'];

function DialogBatal({ b, tutup, selesai }: { b: Booking; tutup: () => void; selesai: (b: Booking) => void }) {
  const [alasan, setAlasan] = useState(ALASAN_BATAL[0]);
  const [sibuk, setSibuk] = useState(false);
  const [galat, setGalat] = useState<string | null>(null);
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    ref.current?.showModal();
  }, []);

  async function batal() {
    setSibuk(true);
    setGalat(null);
    try {
      selesai(await api<Booking>(`/booking/${b.kodeBooking}/batal`, { body: { alasan } }));
    } catch (e) {
      setGalat(e instanceof GalatApi ? e.message : 'Gagal membatalkan.');
      setSibuk(false);
    }
  }

  return (
    <dialog
      ref={ref}
      onClose={tutup}
      className="m-auto w-[min(92vw,440px)] rounded-[28px] bg-white p-6 text-tinta shadow-[0_12px_32px_rgba(15,31,61,.3)] backdrop:bg-navy-900/50"
    >
      <h2 className="text-[24px] font-extrabold tracking-[-.01em] text-navy-900">Batalkan karcis ini?</h2>
      <p className="mt-2 text-[16px] text-tinta-2">
        Kuota <b className="num text-tinta">{b.nomorAntrean}</b> dikembalikan untuk pasien lain. Pembatalan tidak bisa diurungkan.
      </p>
      <fieldset className="mt-5 flex flex-col gap-1">
        <legend className="mb-2 text-[14px] font-bold text-tinta-2">Alasan</legend>
        {ALASAN_BATAL.map((a) => (
          <label key={a} className="flex min-h-12 cursor-pointer items-center gap-3 rounded-[12px] px-2 text-[16px] hover:bg-navy-tipis">
            <input type="radio" name="alasan" className="h-5 w-5 accent-navy" checked={alasan === a} onChange={() => setAlasan(a)} />
            {a}
          </label>
        ))}
      </fieldset>
      {galat && (
        <div className="mt-4">
          <Pesan>{galat}</Pesan>
        </div>
      )}
      <div className="mt-6 flex justify-end gap-2">
        <button className="tombol tombol-teks" onClick={() => ref.current?.close()} disabled={sibuk}>
          Tidak jadi
        </button>
        <button className="tombol tombol-isi" onClick={batal} disabled={sibuk}>
          {sibuk ? 'Membatalkan…' : 'Ya, batalkan'}
        </button>
      </div>
    </dialog>
  );
}

function DetailKarcis() {
  const { kode } = useParams<{ kode: string }>();
  const baruDicetak = useSearchParams().get('baru') === '1';
  const router = useRouter();
  const snackbar = useSnackbar();
  const [b, setB] = useState<Booking | null>(null);
  const [galat, setGalat] = useState<string | null>(null);
  const [dialog, setDialog] = useState(false);
  const [cetak, setCetak] = useState(baruDicetak);

  const [capBaru, setCapBaru] = useState<string[]>([]);
  const terima = useCallback((baru: Booking) => {
    setB((lama) => {
      // Cap jejak yang baru tercap sejak pembaruan terakhir mendarat dengan animasi.
      if (lama?.jejak && baru.jejak) {
        const kunci = baru.jejak.filter((j, i) => j.waktu && !lama.jejak![i]?.waktu).map((j) => j.kunci);
        if (kunci.length) setCapBaru(kunci);
      }
      return baru;
    });
  }, []);
  const muat = useCallback(() => {
    api<Booking>(`/booking/${kode}`)
      .then(terima)
      .catch((e) => setGalat(e.message));
  }, [kode, terima]);

  useEffect(muat, [muat]);
  // Perubahan dari petugas (dipanggil, hasil divalidasi, jadwal dipindah) langsung tampil.
  useKarcisLive(kode, muat);

  // Antrean live: segarkan tiap 15 detik di hari kunjungan.
  const pantau = b?.antrean?.hariIni && ['TERJADWAL', 'CHECK_IN', 'DIPANGGIL', 'DILAYANI'].includes(b.status);
  useEffect(() => {
    if (!pantau) return;
    const t = setInterval(muat, 15000);
    return () => clearInterval(t);
  }, [pantau, muat]);

  useEffect(() => {
    if (!cetak) return;
    const t = setTimeout(() => setCetak(false), 3000);
    return () => clearTimeout(t);
  }, [cetak]);

  if (galat) {
    return (
      <Halaman judul="Karcis" kembali="/karcis">
        <Pesan>{galat}</Pesan>
      </Halaman>
    );
  }
  if (!b) {
    return (
      <Halaman judul="Karcis" kembali="/karcis">
        <Memuat />
      </Halaman>
    );
  }

  const aktif = ['MENUNGGU_BAYAR', 'TERJADWAL', 'CHECK_IN', 'DIPANGGIL', 'DILAYANI'].includes(b.status);
  // "Baru dicetak" hanya berlaku selama karcis masih aktif (mis. bukan setelah langsung dibatalkan).
  const baru = baruDicetak && aktif;
  const a = b.antrean;
  const hariIni = b.tanggal === hariIniWib();
  const dicoret = !aktif && b.status !== 'SELESAI';

  return (
    <Halaman judul={baru ? 'Pendaftaran berhasil' : 'Karcis'} kembali={baru ? '/' : '/karcis'} latar="meja" lebar="lebar" judulWeb={false}>
      <div className="mx-auto grid max-w-[960px] gap-8 pt-2 md:grid-cols-[400px_1fr] md:gap-12 md:pt-12">
        <section className={cetak ? 'mencetak' : ''}>
          {baru && <div className="relative z-10 mx-2 h-3.5 rounded-lg bg-gradient-to-b from-[#1B2232] to-[#2E3648] shadow-[inset_0_3px_4px_rgba(0,0,0,.5)]" aria-hidden="true" />}
          <div className={baru ? '-mt-[7px] overflow-hidden px-2 pb-6' : ''}>
            <div className="gerak-cetak karcis-bayang">
              <div className={`karcis ${baru ? 'karcis-atas-rata' : ''} !px-6 !pb-8 !pt-6`}>
                {b.penunjang ? (
                  <IsiKarcisPenunjang b={b} capBaru={capBaru} dicoret={dicoret} />
                ) : (
                <>
                <div className="kop text-center">Firdaus Hospital</div>
                <div className="mt-1 text-center text-[14px] text-tinta-3">{b.tanggalTeks}</div>
                <div className="mt-4 flex justify-center">
                  <StatusChip status={b.status} />
                </div>
                <div className="label mt-4 text-center">Nomor antrean</div>
                <div className={`nomor mt-2 text-center text-[52px] ${dicoret ? '!text-tinta-3 line-through decoration-[3px]' : ''}`}>{b.nomorAntrean}</div>
                <div className="mt-2 text-center text-[16px] font-bold">Poli {b.layanan?.poli.nama}</div>
                <div className="text-center text-[15px] text-tinta-2">{b.layanan?.dokter.nama}</div>
                {a?.hariIni && a.sedangDipanggil && b.status !== 'DIPANGGIL' && b.status !== 'DILAYANI' && aktif && (
                  <div className="mt-4 flex justify-center">
                    <span className="penanda num">
                      Dipanggil {a.sedangDipanggil} · {a.antreanDiDepan === 0 ? 'Anda berikutnya' : `${a.antreanDiDepan} lagi`}
                    </span>
                  </div>
                )}
                {b.status === 'DIPANGGIL' && (
                  <p className="mt-4 text-center text-[18px] font-extrabold text-navy-900">Silakan masuk ke {b.layanan?.poli.lokasi}</p>
                )}
                <Sobek className="-mx-6 mb-4 mt-6" />
                {aktif && (
                  <div className="mb-4 flex items-center gap-4">
                    <KodeQr isi={b.kodeBooking} ukuran={108} />
                    <div>
                      <div className="label">Kode booking</div>
                      <div className="nomor mt-1 text-[22px]">{b.kodeBooking}</div>
                      <div className="mt-1 text-[14px] leading-snug text-tinta-2">Scan di kiosk lantai 1 untuk check-in</div>
                    </div>
                  </div>
                )}
                <Baris label="Pasien">{b.pasien.nama}</Baris>
                <Baris label="Ruang">{b.layanan?.poli.lokasi ?? '-'}</Baris>
                <Baris label="Jam praktik">
                  <span className="num">{b.layanan ? b.layanan.jamPraktik.split('–').map(jam).join('–') : '-'}</span>
                </Baris>
                <Baris label="Perkiraan">
                  <span className="num">± {b.estimasiJam ? jam(b.estimasiJam) : '-'}</span>
                </Baris>
                <Baris label="Penjamin">{b.penjamin.nama}</Baris>
                {!aktif && <Baris label="Kode booking"><span className="num">{b.kodeBooking}</span></Baris>}
                </>
                )}
                {baru && (
                  <div className="mt-4 flex items-center justify-between gap-3">
                    <span className="max-w-[18ch] text-[14px] leading-snug text-tinta-2">Pemberitahuan juga dikirim ke WhatsApp Anda</span>
                    <span className="cap gerak-cap">
                      TERDAFTAR
                      <small className="block text-[12px] tracking-normal">{b.tanggal.slice(8)}·{b.tanggal.slice(5, 7)}·{b.tanggal.slice(2, 4)}</small>
                    </span>
                  </div>
                )}
              </div>
            </div>
          </div>
          {baru && (
            <div className="flex justify-center">
              <button className="tombol tombol-teks" onClick={() => { setCetak(false); requestAnimationFrame(() => setCetak(true)); }}>
                <Ikon nama="ulang" />
                Lihat karcis dicetak
              </button>
            </div>
          )}
        </section>

        <section className="flex flex-col gap-5 md:pt-4">
          {baru && (
            <div>
              <h1 className="text-[28px] font-extrabold leading-tight tracking-[-.02em] text-navy-900 md:text-[32px]">Karcis Anda sudah dicetak</h1>
              <p className="mt-2 text-[16px] text-tinta-2">
                {b.penunjang
                  ? b.status === 'MENUNGGU_BAYAR'
                    ? 'Selesaikan pembayaran agar jadwal Anda terkunci.'
                    : `Simpan karcis ini dan datang langsung ke ${b.penunjang.unit.lokasi}.`
                  : `Simpan karcis ini. Datang dan check-in di kiosk mulai pukul ${b.checkInMulai ? jamWib(b.checkInMulai) : '-'}.`}
              </p>
            </div>
          )}
          {!baru && (
            <h1 className="hidden text-[32px] font-extrabold leading-tight tracking-[-.02em] text-navy-900 md:block">
              {b.status === 'DIPANGGIL' ? 'Giliran Anda' : aktif ? (hariIni ? 'Kunjungan hari ini' : 'Karcis terjadwal') : b.labelStatus}
            </h1>
          )}
          {b.penunjang && <PanelPenunjang b={b} perbarui={terima} />}
          {a?.hariIni && aktif && b.status !== 'DIPANGGIL' && b.status !== 'DILAYANI' && (
            <div className="rounded-[16px] bg-white p-5 shadow-[0_1px_2px_rgba(15,31,61,.06)]">
              <Baris label="Di depan Anda">
                <span className="num">{a.antreanDiDepan} pasien</span>
              </Baris>
              <Baris label="Perkiraan menunggu">
                <span className="num">± {a.perkiraanMenit} menit</span>
              </Baris>
              <p className="mt-2 text-[13px] text-tinta-3">Diperbarui otomatis setiap 15 detik</p>
            </div>
          )}
          {b.status === 'DIBATALKAN' && b.alasanBatal && <Pesan jenis="info">Dibatalkan: {b.alasanBatal}</Pesan>}
          {aktif && (
            <div className="flex flex-col gap-2 md:flex-row md:flex-wrap">
              {baru ? (
                <Link href="/" className="tombol tombol-isi">
                  Kembali ke beranda
                </Link>
              ) : null}
              {b.bisaUbah && (
                <Link href={`/daftar?ubah=${b.kodeBooking}&l=jadwal`} className="tombol tombol-tonal">
                  <Ikon nama="kalender" />
                  Pindah jadwal
                </Link>
              )}
              {b.bisaBatal && (
                <button className="tombol tombol-teks" onClick={() => setDialog(true)}>
                  Batalkan karcis
                </button>
              )}
            </div>
          )}
          {aktif && !b.bisaBatal && b.status === 'TERJADWAL' && (
            <p className="text-[14px] text-tinta-3">Pembatalan online ditutup 2 jam sebelum jadwal. Hubungi customer care 0851-2601-6909.</p>
          )}
          <div className="rounded-[16px] bg-white p-5 shadow-[0_1px_2px_rgba(15,31,61,.06)]">
            <h2 className="mb-2 text-[16px] font-bold text-navy-900">Riwayat karcis</h2>
            {b.riwayat.map((r, i) => (
              <Baris key={i} label={r.label}>
                <span className="num">{jamWib(r.waktu)}</span>
              </Baris>
            ))}
            {b.jumlahUbah > 0 && <p className="mt-2 text-[13px] text-tinta-3">Jadwal sudah dipindah {b.jumlahUbah} kali (maksimal 2).</p>}
          </div>
        </section>
      </div>

      {dialog && (
        <DialogBatal
          b={b}
          tutup={() => setDialog(false)}
          selesai={(baruB) => {
            setDialog(false);
            setB(baruB);
            snackbar({ pesan: 'Karcis dibatalkan, kuota dikembalikan.', aksi: { label: 'Daftar lagi', onClick: () => router.push('/daftar') } });
          }}
        />
      )}
    </Halaman>
  );
}

export default function HalamanKarcis() {
  return (
    <Suspense>
      <DetailKarcis />
    </Suspense>
  );
}
