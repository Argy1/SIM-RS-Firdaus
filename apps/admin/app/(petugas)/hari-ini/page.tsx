'use client';

import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Baris, Karcis, Memuat, Pesan, Pips, Sobek } from '@firdaus/ui';
import { BilahAtas } from '@/components/kerangka';
import { api, pesanGalat } from '@/lib/api';
import { jamWib } from '@/lib/format';
import { useRealtime } from '@/lib/realtime';
import type { Ringkasan } from '@/lib/tipe';
import { sekarangServer, useJamServer } from '@/lib/waktu';

const angka = (n: number) => n.toLocaleString('id-ID');

export default function HalamanHariIni() {
  const [data, setData] = useState<Ringkasan | null>(null);
  const [galat, setGalat] = useState<string | null>(null);
  const [diperbarui, setDiperbarui] = useState<Date | null>(null);
  const kini = useJamServer(60_000);
  const jeda = useRef<ReturnType<typeof setTimeout>>(undefined);

  const muat = useCallback(async () => {
    try {
      setData(await api<Ringkasan>('/admin/ringkasan'));
      setDiperbarui(sekarangServer());
      setGalat(null);
    } catch (e) {
      setGalat(pesanGalat(e));
    }
  }, []);

  useEffect(() => {
    muat();
    const t = setInterval(muat, 60_000);
    return () => clearInterval(t);
  }, [muat]);

  // Perubahan antrean di mana pun: muat ulang paling cepat tiap 3 detik.
  useRealtime(['admin'], () => {
    clearTimeout(jeda.current);
    jeda.current = setTimeout(muat, 3000);
  });

  const jamKini = kini ? Number(jamWib(kini).slice(0, 2)) : 0;
  const t = data?.total;

  return (
    <>
      <BilahAtas judul="Hari ini">
        {data && (
          <span className="text-[15px] text-tinta-2">
            {data.tanggalTeks}
            {diperbarui && <span className="num"> · diperbarui {jamWib(diperbarui)}</span>}
          </span>
        )}
      </BilahAtas>
      {galat && <Pesan>{galat}</Pesan>}
      {!data && !galat && <Memuat teks="Merangkum kunjungan hari ini…" />}

      {data && t && (
        <div className="grid items-start gap-[18px] lg:grid-cols-[300px_minmax(0,1fr)] 2xl:grid-cols-[300px_minmax(0,1fr)_320px]">
          <Karcis className="!px-5 !pb-7 !pt-5">
            <div className="kop text-center">Struk harian · rawat jalan</div>
            <div className="nomor mt-3 text-center text-[56px]">{angka(t.terdaftar)}</div>
            <div className="text-center text-[14px] text-tinta-3">pasien terdaftar hari ini</div>
            <Sobek className="-mx-5 mb-[10px] mt-[14px]" />
            <Baris label="Daftar online" className="!text-[15px]">
              <span className="num">
                {angka(t.online)} · {t.persenOnline}%
              </span>
            </Baris>
            <Baris label="Daftar di loket" className="!text-[15px]">
              <span className="num">{angka(t.loket)}</span>
            </Baris>
            <Baris label="Penjamin BPJS" className="!text-[15px]">
              <span className="num">{angka(t.bpjs)}</span>
            </Baris>
            <Baris label="Umum · asuransi" className="!text-[15px]">
              <span className="num">
                {angka(t.umum)} · {angka(t.asuransi)}
              </span>
            </Baris>
            <Baris label="Sudah check-in" className="!text-[15px]">
              <span className="num">{angka(t.sudahCheckIn)}</span>
            </Baris>
            <Baris label="Menunggu dipanggil" className="!text-[15px]">
              <span className="num">{angka(t.menunggu)}</span>
            </Baris>
            <Baris label="Selesai diperiksa" className="!text-[15px]">
              <span className="num">{angka(t.selesai)}</span>
            </Baris>
            <Baris label="Rata-rata tunggu" className="!text-[15px]">
              <span className="num">{t.rataTungguMenit === null ? '–' : `${t.rataTungguMenit} menit`}</span>
            </Baris>
            <Baris label="Tidak hadir" className="!text-[15px]">
              <span className="num">{t.tidakHadir}</span>
            </Baris>
            <Baris label="Task ID BPJS" className="!text-[15px]">
              <span className="num">{t.kepatuhanTaskIdPersen === null ? '–' : `${t.kepatuhanTaskIdPersen.toLocaleString('id-ID')}%`}</span>
            </Baris>
          </Karcis>

          <div className="flex min-w-0 flex-col gap-[18px]">
            <Grafik data={data.perJam} jamKini={jamKini} />
            <section className="panel px-[18px] py-4">
              <h2 className="judul-panel">
                Beban poli <span>sisa kuota online hari ini</span>
              </h2>
              <div className="overflow-x-auto">
                <table className="tabel">
                  <thead>
                    <tr>
                      <th scope="col">Poli</th>
                      <th scope="col">Terdaftar</th>
                      <th scope="col">Sisa online</th>
                      <th scope="col">Rata-rata tunggu</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.bebanPoli.slice(0, 8).map((p) => (
                      <tr key={p.kode}>
                        <td className="font-bold">
                          <Link href={`/antrean?poli=${p.kode}`} className="hover:text-navy hover:underline">
                            {p.nama}
                          </Link>
                        </td>
                        <td>{p.terdaftar}</td>
                        <td>
                          <span className="inline-flex items-center gap-2">
                            <Pips sisa={Math.min(p.sisaOnline, 10)} kuota={10} />
                            {p.sisaOnline}
                          </span>
                        </td>
                        <td>{p.rataTungguMenit === null ? '–' : `${p.rataTungguMenit} mnt`}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {data.bebanPoli.length > 8 && <p className="m-0 mt-2 text-[13px] text-tinta-3">+{data.bebanPoli.length - 8} poli lain dengan pasien lebih sedikit</p>}
            </section>
          </div>

          <section className="panel px-[18px] py-4 lg:col-span-2 2xl:col-span-1">
            <h2 className="judul-panel">
              Perlu perhatian <span className="num">{data.perhatian.length}</span>
            </h2>
            <ul className="m-0 list-none p-0">
              {data.perhatian.map((p, i) => (
                <li key={i} className="grid grid-cols-[10px_1fr] gap-3 border-b border-[#F0F2F5] py-[11px] text-[14px] text-tinta-2 last:border-b-0">
                  <i className={`mt-[5px] h-[10px] w-[10px] rounded-full ${p.tingkat === 'penting' ? 'bg-merah' : 'bg-navy'}`} aria-hidden="true" />
                  <div>
                    <b className="block text-[15px] text-tinta">
                      {p.tautan ? (
                        <Link href={p.tautan} className="hover:text-navy hover:underline">
                          {p.judul}
                        </Link>
                      ) : (
                        p.judul
                      )}
                    </b>
                    {p.ket}
                  </div>
                </li>
              ))}
            </ul>
          </section>
        </div>
      )}
    </>
  );
}

function Grafik({ data, jamKini }: { data: Ringkasan['perJam']; jamKini: number }) {
  const nilai = data.map((d) => (d.jam <= jamKini ? d.checkIn : d.perkiraan));
  const maks = Math.max(1, ...nilai);
  const puncak = data[nilai.indexOf(Math.max(...nilai))];
  return (
    <section className="panel px-[18px] py-4">
      <h2 className="judul-panel">
        Kedatangan per jam <span>check-in · perkiraan</span>
      </h2>
      <div
        className="flex h-[190px] items-end gap-2 border-b border-garis"
        role="img"
        aria-label={`Grafik kedatangan per jam. Puncak pukul ${String(puncak?.jam ?? 0).padStart(2, '0')}.00 dengan ${Math.max(...nilai)} pasien.`}
      >
        {data.map((d, i) => {
          const lalu = d.jam <= jamKini;
          return (
            <div key={d.jam} className="group relative flex h-full flex-1 flex-col justify-end">
              <span className="num pointer-events-none absolute inset-x-0 -top-1 text-center text-[11px] font-bold text-tinta-3 opacity-0 transition-opacity group-hover:opacity-100">
                {nilai[i]}
              </span>
              <i
                className={`block rounded-t-[4px] ${lalu ? 'bg-navy' : 'bg-navy-wadah'}`}
                style={{ height: `${Math.max(nilai[i] ? 3 : 0, (nilai[i] / maks) * 92)}%` }}
                title={`${String(d.jam).padStart(2, '0')}.00 · ${lalu ? `${d.checkIn} check-in` : `perkiraan ${d.perkiraan} pasien`}`}
              />
            </div>
          );
        })}
      </div>
      <div className="num flex gap-2 pt-[6px] text-[12px] font-bold text-tinta-3">
        {data.map((d) => (
          <span key={d.jam} className="flex-1 text-center">
            {String(d.jam).padStart(2, '0')}
          </span>
        ))}
      </div>
      <div className="legenda mt-[10px]">
        <span>
          <i className="bg-navy" />
          Sudah check-in
        </span>
        <span>
          <i className="bg-navy-wadah" />
          Perkiraan dari pendaftaran
        </span>
      </div>
    </section>
  );
}
