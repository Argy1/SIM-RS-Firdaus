'use client';

import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { api, GalatApi } from '@/lib/api';
import type { Booking, DaftarSlot, PaketTerapi } from '@/lib/tipe';
import { jam, tanggalPendek } from '@/lib/format';
import { Halaman } from '@/components/kerangka';
import { Baris, Karcis, Memuat, Pesan, Sobek } from '@/components/ui';
import { Bagian, GridJam, PilihTanggal } from '@/components/penunjang';

/** Kartu sesi rehab: satu rujukan = N lubang; lubang ditekan setiap sesi selesai. */
function KartuSesi({ p }: { p: PaketTerapi }) {
  const berikut = p.sesi.find((s) => ['TERJADWAL', 'CHECK_IN'].includes(s.status));
  return (
    <Karcis className="!px-6 !pb-7 !pt-6">
      <div className="kop">Rehab medik · paket {p.jumlahSesi} sesi</div>
      <div className="mt-2 text-[24px] font-extrabold tracking-[-.01em]">{p.layanan.nama}</div>
      <div className="text-[15px] text-tinta-2">
        {p.pasien.nama}
        {p.dokter ? ` · rujukan ${p.dokter.split(',')[0]}` : ''}
      </div>
      <Sobek className="-mx-6 my-4" />
      <div className="label">Kartu sesi</div>
      <ol className="m-0 mt-3 grid list-none grid-cols-4 gap-3 p-0" aria-label={`${p.selesai} dari ${p.jumlahSesi} sesi selesai`}>
        {Array.from({ length: p.jumlahSesi }, (_, i) => {
          const s = p.sesi.find((x) => x.sesiKe === i + 1);
          const selesai = s?.status === 'SELESAI';
          const terjadwal = s && !selesai;
          return (
            <li key={i} className="flex flex-col items-center gap-1 text-[12px] font-bold text-tinta-3">
              <span
                className={`grid h-11 w-11 place-items-center rounded-full text-[15px] font-extrabold ${
                  selesai
                    ? 'bg-meja text-transparent shadow-[inset_0_3px_6px_rgba(15,31,61,.35)]'
                    : terjadwal
                      ? 'bg-navy-tipis text-navy shadow-[inset_0_0_0_3px_#1C3968]'
                      : 'text-tinta-3 shadow-[inset_0_0_0_2px_#B9C1CE]'
                }`}
                aria-hidden="true"
              >
                {i + 1}
              </span>
              <span className="num">{s ? tanggalPendek(s.tanggal).split(' ').slice(1, 3).join(' ') : 'pilih'}</span>
            </li>
          );
        })}
      </ol>
      <Sobek className="-mx-6 my-4" />
      {berikut && (
        <Baris label={`Sesi ${berikut.sesiKe}`}>
          <span className="num">
            {tanggalPendek(berikut.tanggal)} · {jam(berikut.jam ?? '')}
          </span>
        </Baris>
      )}
      <Baris label="Tempat">{p.unit.lokasi}</Baris>
      <Baris label="Sisa sesi">
        <span className="num">
          {p.jumlahSesi - p.selesai} dari {p.jumlahSesi}
        </span>
      </Baris>
      {p.berlakuSampai && (
        <Baris label="Rujukan berlaku">
          <span className="num">s.d. {tanggalPendek(p.berlakuSampai)}</span>
        </Baris>
      )}
    </Karcis>
  );
}

export default function HalamanRehab() {
  const router = useRouter();
  const [data, setData] = useState<PaketTerapi[] | null>(null);
  const [slot, setSlot] = useState<DaftarSlot | null>(null);
  const [tanggal, setTanggal] = useState<string | null>(null);
  const [slotId, setSlotId] = useState<string | null>(null);
  const [galat, setGalat] = useState<string | null>(null);
  const [sibuk, setSibuk] = useState(false);

  const muat = useCallback(() => {
    Promise.all([api<PaketTerapi[]>('/terapi/saya'), api<DaftarSlot>('/penunjang/REHAB/slot', { publik: true })])
      .then(([p, s]) => {
        setData(p);
        setSlot(s);
      })
      .catch((e) => setGalat(e.message));
  }, []);
  useEffect(muat, [muat]);

  const paket = data?.[0];
  const terjadwal = paket ? paket.sesi.filter((s) => s.status !== 'SELESAI').length : 0;
  const bisaPilih = paket && paket.sesi.length < paket.jumlahSesi;
  const sesiBerikut = paket ? Math.max(0, ...paket.sesi.map((s) => s.sesiKe ?? 0)) + 1 : 1;

  async function pilihSesi() {
    if (!paket || !slotId) return;
    setSibuk(true);
    setGalat(null);
    try {
      const b = await api<Booking>(`/terapi/${paket.id}/sesi`, { body: { slotId } });
      router.push(`/karcis/${b.kodeBooking}?baru=1`);
    } catch (e) {
      setGalat(e instanceof GalatApi ? e.message : 'Gagal memilih jadwal.');
      setSibuk(false);
    }
  }

  return (
    <Halaman judul="Rehabilitasi medik" kembali="/" lebar="lebar">
      {galat && <Pesan>{galat}</Pesan>}
      {!data && !galat && <Memuat />}
      {data && !paket && (
        <Karcis className="!px-6 !pb-7 !pt-6 md:max-w-[440px]">
          <div className="kop">Rehab medik</div>
          <p className="mt-3 text-[18px] font-bold text-navy-900">Belum ada paket terapi</p>
          <p className="mt-1 text-[15px] text-tinta-2">Paket sesi dibuat setelah konsultasi dengan dokter rehab medik. Daftar ke Poli Rehabilitasi Medik terlebih dahulu.</p>
        </Karcis>
      )}
      {paket && (
        <div className="grid gap-8 pt-2 md:grid-cols-[400px_1fr] md:gap-12">
          <div className="md:self-start">
            <KartuSesi p={paket} />
          </div>
          <section className="flex flex-col gap-7">
            {bisaPilih ? (
              <>
                <Bagian nomor={1} judul={`Pilih tanggal sesi ${sesiBerikut}`} ket={`Terapi ${paket.layanan.durasiMenit} menit. ${terjadwal ? 'Sesi yang sudah terjadwal tetap berlaku.' : ''}`}>
                  {slot ? <PilihTanggal slot={slot.slot} nilai={tanggal} onPilih={(t) => { setTanggal(t); setSlotId(null); }} /> : <Memuat />}
                </Bagian>
                {tanggal && slot && (
                  <Bagian nomor={2} judul="Pilih jam">
                    <GridJam slot={slot.slot.filter((s) => s.tanggal === tanggal)} nilai={slotId} onPilih={(s) => setSlotId(s.id)} />
                  </Bagian>
                )}
                <button className="tombol tombol-isi !min-h-14 !text-[17px] md:self-start" disabled={!slotId || sibuk} onClick={pilihSesi}>
                  {sibuk ? 'Menyimpan…' : `Simpan jadwal sesi ${sesiBerikut}`}
                </button>
              </>
            ) : (
              <Pesan jenis="info">Semua sesi sudah dijadwalkan. Kontrol ke dokter rehab medik bila perlu paket baru.</Pesan>
            )}
          </section>
        </div>
      )}
    </Halaman>
  );
}
