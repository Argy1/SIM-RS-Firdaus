'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { Ikon, Memuat, Pesan } from '@firdaus/ui';
import { BilahAtas } from '@/components/kerangka';
import { api, pesanGalat } from '@/lib/api';
import { jamWib, tanggalPendek } from '@/lib/format';

type Tab = 'akan' | 'terkirim' | 'gagal';
type BarisAkan = { kunci: string; kode: string; label: string; jadwal: string; kodeBooking: string; nama: string; layanan: string; keterangan: string; status: string };
type BarisKirim = { kunci: string; kode: string; label: string; waktu: string; nama: string; kodeBooking: string | null; isi: string; kanal: string[]; dibaca: boolean; status: string };
type Jawaban<T> = { jumlah: Record<Tab, number>; kirimSekarangTersedia: boolean; kirimSekarangJumlah?: number; sekarang: string; item: T[] };
type Template = { id: string; kode: string; kanal: 'WA' | 'PUSH'; judul: string; isi: string; aktif: boolean; label: string | null; terjadwal: boolean };

const TAB: { nilai: Tab; label: string }[] = [
  { nilai: 'akan', label: 'Akan dikirim' },
  { nilai: 'terkirim', label: 'Terkirim hari ini' },
  { nilai: 'gagal', label: 'Gagal' },
];
const tanggalWib = (iso: string) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta' }).format(new Date(iso));
const kanalTeks = (k: string[]) => k.map((x) => (x === 'WA' ? 'WA' : 'push')).join(' + ');

/** Pesan terjadwal: H-1, 2 jam, puasa, batas bayar, konfirmasi HD (T6). */
export default function HalamanPengingat() {
  const [tab, setTab] = useState<Tab>('akan');
  const [data, setData] = useState<Jawaban<BarisAkan | BarisKirim> | null>(null);
  const [galat, setGalat] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [kirim, setKirim] = useState(false);
  const [template, setTemplate] = useState<Template[] | null>(null);
  const [terbuka, setTerbuka] = useState<Set<string>>(new Set());

  const muat = useCallback(async (t: Tab) => {
    try {
      setData(await api<Jawaban<BarisAkan | BarisKirim>>(`/pengingat?tab=${t}`));
      setGalat(null);
    } catch (e) {
      setGalat(pesanGalat(e));
    }
  }, []);

  useEffect(() => {
    setData(null);
    muat(tab);
    const id = setInterval(() => muat(tab), 30_000);
    return () => clearInterval(id);
  }, [muat, tab]);

  // Kelompok: jenis + tanggal kirim (mis. "Pengingat H-1 · Rabu 25 Nov").
  const kelompok = useMemo(() => {
    if (!data) return [];
    const peta = new Map<string, { judul: string; jam: string; baris: (BarisAkan | BarisKirim)[] }>();
    for (const b of data.item) {
      const waktu = 'jadwal' in b ? b.jadwal : b.waktu;
      const kunci = tab === 'akan' ? `${b.kode}:${tanggalWib(waktu)}` : `${b.kode}`;
      const judul = tab === 'akan' ? `${b.label} · dikirim ${tanggalPendek(tanggalWib(waktu))}` : b.label;
      const g = peta.get(kunci) ?? { judul, jam: jamWib(waktu), baris: [] };
      g.baris.push(b);
      peta.set(kunci, g);
    }
    return [...peta.values()];
  }, [data, tab]);

  const kirimSekarang = async () => {
    setKirim(true);
    try {
      const r = await api<{ terkirim: number }>('/pengingat/kirim-sekarang', { body: {} });
      setInfo(`${r.terkirim} pesan dikirim sekarang. Lihat hasilnya di WA demo atau aplikasi pasien.`);
      await muat(tab);
    } catch (e) {
      setGalat(pesanGalat(e));
    } finally {
      setKirim(false);
    }
  };

  const kosong = data && !data.item.length;

  return (
    <>
      <BilahAtas judul="Pengingat">
        {data && <span className="num text-[15px] text-tinta-2">Jam demo {jamWib(data.sekarang)} · diperbarui tiap 30 detik</span>}
      </BilahAtas>

      <div className="flex flex-wrap items-center gap-[10px]">
        <div className="flex flex-wrap gap-2" role="tablist" aria-label="Status pesan">
          {TAB.map((t) => (
            <button key={t.nilai} type="button" role="tab" aria-selected={tab === t.nilai} className={`chip ${tab === t.nilai ? 'chip-pilih' : ''}`} onClick={() => setTab(t.nilai)}>
              {t.label}
              <span className="num text-[12px] font-extrabold">{data?.jumlah[t.nilai] ?? '·'}</span>
            </button>
          ))}
        </div>
        <button type="button" className="tombol tombol-teks ml-auto !min-h-10 !text-[14px]" onClick={async () => setTemplate(template ? null : await api<Template[]>('/pengingat/template'))}>
          <Ikon nama="dok" />
          {template ? 'Tutup template' : 'Lihat template'}
        </button>
      </div>

      {galat && <Pesan>{galat}</Pesan>}
      {info && <Pesan jenis="info">{info}</Pesan>}

      {template && (
        <section className="panel px-[18px] py-4" aria-label="Template pesan">
          <h2 className="judul-panel">
            Template pesan <span>sama untuk WA &amp; push · variabel dalam {'{kurung kurawal}'}</span>
          </h2>
          <div className="grid gap-3 lg:grid-cols-2">
            {template
              .filter((t) => t.kanal === 'WA' && t.terjadwal)
              .map((t) => (
                <div key={t.id} className="rounded-[12px] bg-layar px-4 py-3">
                  <div className="flex items-center justify-between gap-2">
                    <b className="text-[15px] text-navy-900">{t.label}</b>
                    <code className="text-[12px] font-bold text-tinta-3">{t.kode}</code>
                  </div>
                  <p className="m-0 mt-1 text-[14px] leading-[1.55] text-tinta-2">
                    {t.isi.split(/(\{\w+\})/g).map((bag, i) =>
                      /^\{\w+\}$/.test(bag) ? (
                        <em key={i} className="rounded-[4px] bg-navy-tipis px-[3px] font-extrabold not-italic text-navy">
                          {bag}
                        </em>
                      ) : (
                        bag
                      ),
                    )}
                  </p>
                </div>
              ))}
          </div>
        </section>
      )}

      {!data && !galat && <Memuat teks="Memuat pesan terjadwal…" />}
      {kosong && (
        <div className="panel px-6 py-10 text-center text-tinta-2">
          {tab === 'akan' ? 'Tidak ada pesan yang menunggu dalam 36 jam ke depan.' : tab === 'terkirim' ? 'Belum ada pengingat terkirim hari ini.' : 'Tidak ada pesan gagal dalam 7 hari terakhir.'}
        </div>
      )}

      {data && !kosong && (
        <div className="flex flex-col gap-2">
          {kelompok.map((g) => (
            <section key={g.judul} aria-label={g.judul} className="flex flex-col gap-2">
              <div className="grup-pesan">
                <span>
                  {g.judul} · {g.baris.length} pesan
                </span>
                {tab === 'akan' && <span className="num">mulai {g.jam}</span>}
              </div>
              {g.baris.slice(0, terbuka.has(g.judul) ? g.baris.length : 8).map((b) =>
                'jadwal' in b ? (
                  <div key={b.kunci} className="baris-pesan">
                    <span className="w">{jamWib(b.jadwal)}</span>
                    <div className="min-w-0">
                      <b className="truncate">
                        {b.nama} · {b.layanan}
                      </b>
                      <small className="truncate">
                        {b.keterangan} · {b.kodeBooking}
                      </small>
                    </div>
                    {b.status === 'MENUNGGU_BAYAR' ? <span className="st st-amber">Menunggu bayar</span> : <span className="st st-navy">Antre</span>}
                  </div>
                ) : (
                  <div key={b.kunci} className="baris-pesan">
                    <span className="w">{jamWib(b.waktu)}</span>
                    <div className="min-w-0">
                      <b className="truncate">
                        {b.nama}
                        {b.kodeBooking ? ` · ${b.kodeBooking}` : ''}
                      </b>
                      <small className="truncate">
                        {kanalTeks(b.kanal)} · {b.isi}
                      </small>
                    </div>
                    {b.status === 'GAGAL' ? (
                      <span className="st st-merah">
                        <Ikon nama="peringatan" />
                        Gagal
                      </span>
                    ) : b.dibaca ? (
                      <span className="st st-wadah">
                        <Ikon nama="centangDua" />
                        Dibaca
                      </span>
                    ) : (
                      <span className="st st-hijau">
                        <Ikon nama="centang" />
                        Terkirim
                      </span>
                    )}
                  </div>
                ),
              )}
              {g.baris.length > 8 && (
                <button
                  type="button"
                  className="tombol tombol-teks self-start !min-h-9 !text-[14px]"
                  aria-expanded={terbuka.has(g.judul)}
                  onClick={() =>
                    setTerbuka((t) => {
                      const n = new Set(t);
                      if (n.has(g.judul)) n.delete(g.judul);
                      else n.add(g.judul);
                      return n;
                    })
                  }
                >
                  {terbuka.has(g.judul) ? 'Ringkas kelompok ini' : `Tampilkan semua ${g.baris.length} pesan`}
                </button>
              )}
            </section>
          ))}
        </div>
      )}

      {tab === 'akan' && data?.kirimSekarangTersedia && (
        <div className="sticky bottom-0 -mx-6 mt-auto flex flex-wrap items-center gap-3 border-t border-garis bg-meja/95 px-6 py-3 backdrop-blur">
          <button type="button" className="tombol tombol-isi" disabled={kirim || !data.kirimSekarangJumlah} onClick={kirimSekarang}>
            <Ikon nama="kirim" />
            {kirim ? 'Mengirim…' : 'Kirim sekarang (demo)'}
          </button>
          <span className="text-[14px] text-tinta-2">
            {data.kirimSekarangJumlah
              ? `Jam demo baru ${jamWib(data.sekarang)}. Tombol ini mengirim ${data.kirimSekarangJumlah} pesan yang dijadwalkan hari ini tanpa menunggu jamnya; pesan untuk besok tetap menunggu.`
              : 'Tidak ada lagi pesan untuk hari ini. Pesan untuk besok terkirim sesuai jadwalnya.'}
          </span>
        </div>
      )}
    </>
  );
}
