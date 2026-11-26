'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { api, GalatApi } from '@/lib/api';
import type { DaftarSlot, JadwalHd } from '@/lib/tipe';
import { jam, tanggalPendek } from '@/lib/format';
import { Halaman } from '@/components/kerangka';
import { Ikon } from '@/components/ikon';
import { Baris, Karcis, Memuat, Pesan, Sobek } from '@/components/ui';
import { useSnackbar } from '@/components/penyedia';

const NAMA_SHIFT = { PAGI: 'Shift 1 · pagi', SIANG: 'Shift 2 · siang', SORE: 'Shift 3 · sore' };

export default function HalamanHd() {
  const snackbar = useSnackbar();
  const [data, setData] = useState<JadwalHd[] | null>(null);
  const [galat, setGalat] = useState<string | null>(null);
  const [tukar, setTukar] = useState<{ kode: string; tanggal: string } | null>(null);
  const [sibuk, setSibuk] = useState<string | null>(null);

  const muat = useCallback(() => {
    api<JadwalHd[]>('/hd/saya')
      .then(setData)
      .catch((e) => setGalat(e.message));
  }, []);
  useEffect(muat, [muat]);

  async function konfirmasi(kode: string) {
    setSibuk(kode);
    try {
      await api(`/booking/${kode}/konfirmasi-hadir`, { body: {} });
      snackbar({ pesan: 'Kehadiran dikonfirmasi. Sampai jumpa di unit HD.' });
      muat();
    } catch (e) {
      snackbar({ pesan: e instanceof GalatApi ? e.message : 'Gagal mengonfirmasi.' });
    } finally {
      setSibuk(null);
    }
  }

  return (
    <Halaman judul="Hemodialisa" kembali="/" lebar="lebar">
      {galat && <Pesan>{galat}</Pesan>}
      {!data && !galat && <Memuat />}
      {data && !data.length && (
        <Karcis className="!px-6 !pb-7 !pt-6 md:max-w-[440px]">
          <div className="kop">Jadwal rutin HD</div>
          <p className="mt-3 text-[18px] font-bold text-navy-900">Belum ada jadwal hemodialisa</p>
          <p className="mt-1 text-[15px] text-tinta-2">Jadwal rutin dibuat oleh unit HD setelah ada pengantar dokter. Hubungi unit HD di lantai 3.</p>
        </Karcis>
      )}
      {data?.map((j) => {
        const [berikut, ...lainnya] = j.mendatang;
        return (
          <div key={j.pasien.id} className="grid gap-8 pt-2 md:grid-cols-[400px_1fr] md:gap-12">
            <Karcis className="!px-6 !pb-7 !pt-6 md:self-start">
              <div className="kop">Jadwal rutin HD</div>
              <div className="mt-2 text-[24px] font-extrabold tracking-[-.01em]">
                {j.namaHari.join(' & ')} · {NAMA_SHIFT[j.shift].split(' · ')[0]}
              </div>
              <div className="text-[15px] text-tinta-2">
                {j.pasien.nama}
                {j.mesin ? ` · mesin ${j.mesin.replace('HD-0', '')}` : ''}
              </div>
              <Sobek className="-mx-6 my-4" />
              {berikut && (
                <>
                  <Baris label="Berikutnya">
                    <span className="num">
                      {berikut.hari} {tanggalPendek(berikut.tanggal).split(' ').slice(1).join(' ')} · {jam(berikut.jam)}
                    </span>
                  </Baris>
                  <Baris label="Datang">
                    <span className="num">30 menit sebelumnya</span>
                  </Baris>
                </>
              )}
              <Baris label="Tempat">{j.lokasi ?? 'Unit Hemodialisa'}</Baris>
              <Baris label="Bulan ini">
                <span className="num">
                  {j.bulanIni.selesai} dari {j.bulanIni.total} sesi
                </span>
              </Baris>
            </Karcis>

            <section className="flex flex-col gap-4">
              {berikut &&
                (berikut.dikonfirmasiPada ? (
                  <Pesan jenis="info">
                    Kehadiran {berikut.hari} sudah dikonfirmasi. Bawa buku catatan HD.
                  </Pesan>
                ) : (
                  <div className="flex flex-col gap-3 rounded-[16px] bg-white p-5 shadow-[0_1px_2px_rgba(15,31,61,.06)]">
                    <p className="flex items-start gap-3 text-[15px] text-tinta-2">
                      <Ikon nama="jam" className="mt-0.5 h-5 w-5 flex-none text-navy" />
                      <span>
                        <b className="text-tinta">Konfirmasi kehadiran {berikut.hari}.</b> Bila tidak bisa, ajukan tukar jadwal paling lambat sehari sebelumnya pukul 18.00.
                      </span>
                    </p>
                    <button className="tombol tombol-isi !min-h-14 !text-[17px]" disabled={sibuk === berikut.kodeBooking} onClick={() => konfirmasi(berikut.kodeBooking)}>
                      Saya hadir {berikut.hari}
                    </button>
                  </div>
                ))}
              <h2 className="mt-2 text-[18px] font-extrabold text-navy-900">Jadwal mendatang</h2>
              <ul className="daftar m-0 list-none p-0">
                {j.mendatang.map((m) => (
                  <li key={m.kodeBooking} className="butir !grid-cols-[1fr_auto]">
                    <span>
                      <b className="num">
                        {m.hari}, {tanggalPendek(m.tanggal).split(' ').slice(1).join(' ')} · {jam(m.jam)}
                      </b>
                      <small>
                        {m.tukar ? `Minta tukar ke ${tanggalPendek(m.tukar.tanggal)} ${jam(m.tukar.jam)} · menunggu petugas HD` : m.dikonfirmasiPada ? 'Sudah konfirmasi hadir' : 'Belum konfirmasi'}
                      </small>
                    </span>
                    {!m.tukar && m.status === 'TERJADWAL' && (
                      <button className="tombol tombol-teks !min-h-10" onClick={() => setTukar({ kode: m.kodeBooking, tanggal: m.tanggal })}>
                        Tukar
                      </button>
                    )}
                  </li>
                ))}
              </ul>
              {lainnya.length === 0 && !berikut && <p className="text-[15px] text-tinta-3">Belum ada jadwal mendatang.</p>}
              <Link href="/karcis" className="text-[15px] font-bold text-navy">
                Lihat semua karcis
              </Link>
            </section>
          </div>
        );
      })}
      {tukar && <DialogTukar kode={tukar.kode} tanggalAsal={tukar.tanggal} tutup={() => setTukar(null)} selesai={() => { setTukar(null); snackbar({ pesan: 'Permintaan tukar dikirim ke petugas HD.' }); muat(); }} />}
    </Halaman>
  );
}

function DialogTukar({ kode, tanggalAsal, tutup, selesai }: { kode: string; tanggalAsal: string; tutup: () => void; selesai: () => void }) {
  const [slot, setSlot] = useState<DaftarSlot | null>(null);
  const [pilih, setPilih] = useState<string | null>(null);
  const [alasan, setAlasan] = useState('');
  const [galat, setGalat] = useState<string | null>(null);
  const [sibuk, setSibuk] = useState(false);
  const ref = useCallback((d: HTMLDialogElement | null) => d?.showModal(), []);

  useEffect(() => {
    api<DaftarSlot>('/penunjang/HD/slot', { publik: true }).then(setSlot).catch((e) => setGalat(e.message));
  }, []);

  const pilihan = slot?.slot.filter((s) => s.tanggal !== tanggalAsal && s.bisaDipesan).slice(0, 18) ?? [];
  async function kirim() {
    if (!pilih) return;
    setSibuk(true);
    try {
      await api(`/booking/${kode}/tukar`, { body: { slotId: pilih, alasan: alasan.trim() || undefined } });
      selesai();
    } catch (e) {
      setGalat(e instanceof GalatApi ? e.message : 'Gagal mengirim permintaan.');
      setSibuk(false);
    }
  }
  return (
    <dialog ref={ref} onClose={tutup} className="m-auto w-[min(92vw,480px)] rounded-[28px] bg-white p-6 text-tinta shadow-[0_12px_32px_rgba(15,31,61,.3)] backdrop:bg-navy-900/50">
      <h2 className="text-[24px] font-extrabold tracking-[-.01em] text-navy-900">Tukar jadwal HD</h2>
      <p className="mt-1 text-[15px] text-tinta-2">Pilih shift pengganti. Petugas HD memastikan mesin tersedia sebelum menyetujui.</p>
      {!slot ? (
        <Memuat />
      ) : (
        <div className="mt-4 grid max-h-[46vh] grid-cols-2 gap-2 overflow-y-auto" role="radiogroup" aria-label="Shift pengganti">
          {pilihan.map((s) => (
            <button key={s.id} type="button" role="radio" aria-checked={pilih === s.id} onClick={() => setPilih(s.id)} className={`rounded-[12px] px-3 py-2 text-left text-[14px] ${pilih === s.id ? 'bg-navy text-white' : 'bg-white shadow-[inset_0_0_0_1px_#C3CAD6] hover:bg-navy-tipis'}`}>
              <b className="block">
                {s.hari} {Number(s.tanggal.slice(8))}
              </b>
              <span className="num">
                {jam(s.jamMulai)} · sisa {s.sisa} mesin
              </span>
            </button>
          ))}
        </div>
      )}
      <label className="field mt-5">
        <input className="kotak" value={alasan} onChange={(e) => setAlasan(e.target.value)} maxLength={200} placeholder="mis. ada acara keluarga" />
        <span className="label-field">Alasan (opsional)</span>
      </label>
      {galat && (
        <div className="mt-4">
          <Pesan>{galat}</Pesan>
        </div>
      )}
      <div className="mt-6 flex justify-end gap-2">
        <button className="tombol tombol-teks" onClick={tutup} disabled={sibuk}>
          Batal
        </button>
        <button className="tombol tombol-isi" onClick={kirim} disabled={!pilih || sibuk}>
          {sibuk ? 'Mengirim…' : 'Ajukan tukar'}
        </button>
      </div>
    </dialog>
  );
}
