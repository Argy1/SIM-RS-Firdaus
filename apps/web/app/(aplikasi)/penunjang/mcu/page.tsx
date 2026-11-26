'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';
import { api, GalatApi } from '@/lib/api';
import type { Booking, DaftarSlot, Katalog, Pasien } from '@/lib/tipe';
import { jam, rupiah, tanggalPanjang } from '@/lib/format';
import { Halaman } from '@/components/kerangka';
import { Ikon } from '@/components/ikon';
import { Baris, Karcis, Memuat, Pesan, Pips, Sobek } from '@/components/ui';
import { Bagian, PilihPasien, PilihTanggal } from '@/components/penunjang';

type Paket = Katalog['paketMcu'][number];

export default function HalamanMcu() {
  const router = useRouter();
  const [katalog, setKatalog] = useState<Katalog | null>(null);
  const [pasien, setPasien] = useState<Pasien[]>([]);
  const [slot, setSlot] = useState<DaftarSlot | null>(null);
  const [paket, setPaket] = useState<Paket | null>(null);
  const [pasienId, setPasienId] = useState<string | null>(null);
  const [tanggal, setTanggal] = useState<string | null>(null);
  const [galat, setGalat] = useState<string | null>(null);
  const [sibuk, setSibuk] = useState(false);

  useEffect(() => {
    Promise.all([api<Katalog>('/penunjang/katalog', { publik: true }), api<Pasien[]>('/akun/pasien'), api<DaftarSlot>('/penunjang/MCU/slot', { publik: true })])
      .then(([k, p, s]) => {
        setKatalog(k);
        setPasien(p);
        setPasienId(p.find((x) => x.hubungan === 'DIRI_SENDIRI')?.id ?? p[0]?.id ?? null);
        setSlot(s);
      })
      .catch((e) => setGalat(e.message));
  }, []);

  const slotTanggal = useMemo(() => slot?.slot.find((s) => s.tanggal === tanggal && s.bisaDipesan) ?? null, [slot, tanggal]);
  const unit = katalog?.unit.find((u) => u.jenis === 'MCU');

  async function daftar() {
    if (!paket || !pasienId || !slotTanggal) return;
    setSibuk(true);
    setGalat(null);
    try {
      const b = await api<Booking>('/booking/penunjang', { body: { pasienId, unit: 'MCU', slotId: slotTanggal.id, paketMcu: paket.kode } });
      router.push(`/karcis/${b.kodeBooking}?baru=1`);
    } catch (e) {
      setGalat(e instanceof GalatApi ? e.message : 'Pendaftaran gagal.');
      setSibuk(false);
    }
  }

  if (!katalog) {
    return (
      <Halaman judul="Medical Check Up" kembali="/">
        {galat ? <Pesan>{galat}</Pesan> : <Memuat />}
      </Halaman>
    );
  }

  if (!paket) {
    return (
      <Halaman judul="Medical Check Up" kembali="/" lebar="lebar">
        <div className="grid gap-8 pt-2 md:grid-cols-[1fr_360px] md:gap-12">
          <section className="flex flex-col gap-4">
            <p className="text-[16px] text-tinta-2">Paket dan harga sesuai rsfirdaus.com. Bayar di muka lewat QRIS atau virtual account, lalu datang pagi dalam keadaan puasa.</p>
            <ul className="daftar m-0 list-none p-0">
              {katalog.paketMcu.map((p) => (
                <li key={p.kode}>
                  <button type="button" className="butir !grid-cols-[1fr_auto_24px]" onClick={() => setPaket(p)}>
                    <span>
                      <b>{p.nama}</b>
                      <small>
                        {[`${p.item.length} pemeriksaan`, p.item.length > 1 ? p.item.slice(0, 3).join(', ') : ''].filter(Boolean).join(' · ')}
                      </small>
                    </span>
                    <b className="num text-[16px]">{rupiah(p.harga)}</b>
                    <Ikon nama="kanan" />
                  </button>
                </li>
              ))}
            </ul>
          </section>
          <aside className="hidden md:block">
            <Karcis className="!px-6 !pb-7 !pt-6">
              <div className="kop">Unit MCU</div>
              <Baris label="Tempat">{unit?.lokasi}</Baris>
              <Baris label="Jam datang">
                <span className="num">
                  {jam(unit?.jamBuka ?? '07:30')}–{jam('09:30')}
                </span>
              </Baris>
              <Baris label="Hasil">2 hari kerja</Baris>
              <Sobek className="-mx-6 my-4" />
              <p className="text-[14px] text-tinta-2">MCU perusahaan didaftarkan HRD lewat admin (tahap lanjut).</p>
            </Karcis>
          </aside>
        </div>
      </Halaman>
    );
  }

  const kuotaTotal = slotTanggal?.kapasitas ?? 0;
  return (
    <Halaman judul={paket.nama} kembali={true} lebar="lebar">
      <div className="grid gap-8 pt-2 md:grid-cols-[400px_1fr] md:gap-12">
        <Karcis className="!px-6 !pb-7 !pt-6 md:self-start">
          <div className="flex items-baseline justify-between gap-3">
            <span className="kop">Paket MCU</span>
            <b className="num text-[20px]">{rupiah(paket.harga)}</b>
          </div>
          <div className="mt-2 text-[24px] font-extrabold tracking-[-.01em]">{paket.nama}</div>
          {paket.deskripsi && <p className="text-[14px] text-tinta-2">{paket.deskripsi}</p>}
          <Sobek className="-mx-6 my-4" />
          <div className="label mb-2">Isi paket</div>
          <ul className="m-0 grid list-none grid-cols-2 gap-x-4 gap-y-1 p-0 text-[15px] text-tinta-2">
            {paket.item.map((i) => (
              <li key={i}>{i}</li>
            ))}
          </ul>
          {paket.persiapan && (
            <>
              <Sobek className="-mx-6 my-4" />
              <div className="label mb-1">Persiapan</div>
              <p className="text-[15px] text-tinta-2">{paket.persiapan}</p>
            </>
          )}
        </Karcis>

        <section className="flex flex-col gap-7">
          <Bagian nomor={1} judul="Untuk siapa?">
            <PilihPasien pasien={pasien} nilai={pasienId} onPilih={(p) => setPasienId(p.id)} />
          </Bagian>
          <Bagian nomor={2} judul="Pilih tanggal" ket="Kuota harian. Tanggal yang penuh tetap terlihat, hanya tidak bisa dipilih.">
            {slot ? <PilihTanggal slot={slot.slot} nilai={tanggal} onPilih={setTanggal} /> : <Memuat />}
            {slotTanggal && (
              <div className="rounded-[16px] bg-white px-5 py-3 shadow-[0_1px_2px_rgba(15,31,61,.06)]">
                <Baris label={`Kuota ${tanggalPanjang(slotTanggal.tanggal).split(',')[0]}`}>
                  <Pips sisa={Math.round((slotTanggal.sisa / Math.max(kuotaTotal, 1)) * 10)} kuota={10} />
                  <span className="num">
                    Sisa {slotTanggal.sisa} dari {kuotaTotal}
                  </span>
                </Baris>
                <Baris label="Datang">
                  <span className="num">{jam(slotTanggal.jamMulai)} · puasa 10 jam</span>
                </Baris>
              </div>
            )}
          </Bagian>
          {galat && <Pesan>{galat}</Pesan>}
          <div className="flex flex-col gap-2 md:flex-row">
            <button className="tombol tombol-isi !min-h-14 !text-[17px]" disabled={!pasienId || !slotTanggal || sibuk} onClick={daftar}>
              {sibuk ? 'Menyiapkan tagihan…' : `Lanjut bayar ${rupiah(paket.harga)}`}
            </button>
            <button className="tombol tombol-teks" onClick={() => setPaket(null)}>
              Pilih paket lain
            </button>
          </div>
          <p className="text-[13px] text-tinta-3">Instruksi puasa dikirim lewat WhatsApp sehari sebelumnya.</p>
        </section>
      </div>
    </Halaman>
  );
}
