'use client';

import { useCallback, useEffect, useState } from 'react';
import { Ikon, Memuat, Pesan } from '@firdaus/ui';
import { BilahAtas } from '@/components/kerangka';
import { api, pesanGalat, unduhBerkas } from '@/lib/api';

type Periode = 'hari' | '7' | '30';
type Laporan = {
  periode: Periode;
  rentang: { dari: string; sampai: string; teks: string };
  total: { kunjungan: number; pendaftaran: number; tidakHadir: number };
  kpi: {
    online: { nilai: number; target: number };
    tungguAdmisi: { nilai: number | null; dasar: number; turunPersen: number | null; target: number };
    tidakHadir: { nilai: number; target: number };
    taskBpjs: { nilai: number; target: number };
  };
  deret: { label: string; tanggal: string | null; n: number; tutup: boolean }[];
  perPoli: { nama: string; n: number }[];
  penjamin: { nama: string; n: number }[];
  sumber: { nama: string; n: number; online: boolean }[];
  tungguAdmisi: { label: string; n: number }[];
  survei: { n: number; rata: number; bintang: { nilai: number; n: number }[]; kutipan: { teks: string; nilai: number; poli: string | null } | null };
  perDokter: { nama: string; poli: string; kunjungan: number; onlinePersen: number; tungguPoliMenit: number; tidakHadirPersen: number; kepuasan: number | null }[];
};

const angka = (n: number) => n.toLocaleString('id-ID');
const desimal = (n: number) => n.toLocaleString('id-ID', { maximumFractionDigits: 1 });
const PERIODE: { nilai: Periode; label: string }[] = [
  { nilai: 'hari', label: 'Hari ini' },
  { nilai: '7', label: '7 hari' },
  { nilai: '30', label: '30 hari' },
];

function Target({ nama, nilai, lebar, garis, tercapai, ket }: { nama: string; nilai: string; lebar: number; garis: number; tercapai: boolean | null; ket: string }) {
  return (
    <div className="target">
      <span className="nm">{nama}</span>
      <span className="nl">{nilai}</span>
      <div className="peluru" aria-hidden="true">
        <i style={{ width: `${Math.min(100, Math.max(0, lebar))}%` }} />
        <s style={{ left: `${garis}%` }} />
      </div>
      <span className={`ket-t ${tercapai === null ? 'text-tinta-3' : tercapai ? 'text-hijau' : 'text-merah'}`}>
        {tercapai !== null && <Ikon nama={tercapai ? 'centang' : 'peringatan'} />}
        {ket}
      </span>
    </div>
  );
}

function Kolom({ data, tinggi, langkah }: { data: { label: string; n: number; tip: string; lemah?: boolean }[]; tinggi: number; langkah: number }) {
  const maks = Math.max(1, ...data.map((d) => d.n));
  const atas = Math.ceil(maks / langkah) * langkah;
  return (
    <div className="grafik-kolom" style={{ height: tinggi }}>
      <div className="sumbu" aria-hidden="true">
        {[0, 0.5, 1].map((f) => (
          <span key={f} style={{ bottom: `${f * 100}%` }}>
            <em>{angka(Math.round(atas * f))}</em>
          </span>
        ))}
      </div>
      {data.map((d, i) => (
        <div key={i} className={`kolom ${d.lemah ? 'lemah' : ''}`} tabIndex={0} aria-label={d.tip}>
          <i style={{ height: `${(d.n / atas) * 100}%` }} />
          <span className="tip">{d.tip}</span>
        </div>
      ))}
    </div>
  );
}

function Batang({ data, termal = false }: { data: { nama: string; n: number }[]; termal?: boolean }) {
  const maks = Math.max(1, ...data.map((d) => d.n));
  return (
    <div>
      {data.map((d) => (
        <div key={d.nama} className={`batang ${termal ? 'termal' : ''}`}>
          <span className="truncate">{d.nama}</span>
          <span className="jalur" aria-hidden="true">
            <i style={{ width: `${(d.n / maks) * 100}%` }} />
          </span>
          <b>{angka(d.n)}</b>
        </div>
      ))}
    </div>
  );
}

/** Laporan manajemen: target proyek, kunjungan, penjamin, sumber, tunggu, kepuasan, per dokter. */
export default function HalamanLaporan() {
  const [periode, setPeriode] = useState<Periode>('30');
  const [data, setData] = useState<Laporan | null>(null);
  const [galat, setGalat] = useState<string | null>(null);
  const [unduh, setUnduh] = useState(false);

  const muat = useCallback(async (p: Periode) => {
    try {
      setData(await api<Laporan>(`/laporan?periode=${p}`));
      setGalat(null);
    } catch (e) {
      setGalat(pesanGalat(e));
    }
  }, []);

  useEffect(() => {
    muat(periode);
  }, [muat, periode]);

  const k = data?.kpi;
  const hariIni = data?.periode === 'hari';
  const namaHari = (tgl: string) => new Intl.DateTimeFormat('id-ID', { weekday: 'long', day: 'numeric', month: 'short', timeZone: 'UTC' }).format(new Date(tgl + 'T00:00:00Z'));

  return (
    <>
      <BilahAtas judul="Laporan">
        {data && (
          <span className="num text-[15px] text-tinta-2">
            {data.rentang.teks} · <span className="rounded-[6px] bg-demo px-2 py-[2px] text-[11px] font-extrabold tracking-[.1em] text-demo-teks">DATA DEMO</span>
          </span>
        )}
      </BilahAtas>

      <div className="jangan-cetak flex flex-wrap items-center gap-[10px]">
        <div className="segmen" role="group" aria-label="Periode laporan">
          {PERIODE.map((p) => (
            <button key={p.nilai} type="button" aria-pressed={periode === p.nilai} onClick={() => setPeriode(p.nilai)}>
              {p.label}
            </button>
          ))}
        </div>
        <span className="text-[13px] font-semibold text-tinta-3">Kunjungan poli · semua poli & penjamin</span>
        <div className="ml-auto flex gap-[10px]">
          <button
            type="button"
            className="tombol tombol-tonal !min-h-10 !px-4 !text-[14px]"
            disabled={unduh}
            onClick={async () => {
              setUnduh(true);
              try {
                await unduhBerkas(`/laporan/csv?periode=${periode}`, 'laporan-kunjungan.csv');
              } catch (e) {
                setGalat(pesanGalat(e));
              } finally {
                setUnduh(false);
              }
            }}
          >
            <Ikon nama="unduh" />
            {unduh ? 'Menyiapkan…' : 'Unduh CSV'}
          </button>
          <button type="button" className="tombol tombol-garis !min-h-10 !px-4 !text-[14px]" onClick={() => window.print()}>
            <Ikon nama="cetak" />
            Cetak PDF
          </button>
        </div>
      </div>

      <div className="hanya-cetak">
        <div className="flex items-center justify-between border-b-2 border-navy-900 pb-2">
          <b className="text-[18px] text-navy-900">Laporan kunjungan poli · Firdaus Hospital</b>
          <span className="text-[13px] text-tinta-3">{data?.rentang.teks} · data demo</span>
        </div>
      </div>

      {galat && <Pesan>{galat}</Pesan>}
      {!data && !galat && <Memuat teks="Menghitung laporan…" />}

      {data && k && (
        <>
          <div className="grid items-start gap-4 lg:grid-cols-[340px_minmax(0,1fr)]">
            <section className="panel px-[18px] py-[6px]" aria-label="Target proyek">
              <Target
                nama="Daftar online"
                nilai={`${desimal(k.online.nilai)}%`}
                lebar={k.online.nilai}
                garis={k.online.target}
                tercapai={k.online.nilai >= k.online.target}
                ket={`Target ≥ ${k.online.target}% ${k.online.nilai >= k.online.target ? 'tercapai' : 'belum tercapai'}`}
              />
              <Target
                nama="Rata-rata tunggu di admisi"
                nilai={k.tungguAdmisi.nilai === null ? '–' : `${desimal(k.tungguAdmisi.nilai)} mnt`}
                lebar={k.tungguAdmisi.nilai === null ? 0 : (k.tungguAdmisi.nilai / k.tungguAdmisi.dasar) * 100}
                garis={100 - k.tungguAdmisi.target}
                tercapai={k.tungguAdmisi.turunPersen === null ? null : k.tungguAdmisi.turunPersen >= k.tungguAdmisi.target}
                ket={
                  k.tungguAdmisi.turunPersen === null
                    ? 'Belum ada antrean loket di periode ini'
                    : `Turun ${k.tungguAdmisi.turunPersen}% dari ${k.tungguAdmisi.dasar} mnt · target ${k.tungguAdmisi.target}%`
                }
              />
              <Target
                nama="Tidak hadir"
                nilai={`${desimal(k.tidakHadir.nilai)}%`}
                lebar={(k.tidakHadir.nilai / k.tidakHadir.target) * 100}
                garis={100}
                tercapai={hariIni ? null : k.tidakHadir.nilai < k.tidakHadir.target}
                ket={hariIni ? 'Sementara, sesi hari ini masih berjalan' : `Target < ${k.tidakHadir.target}% ${k.tidakHadir.nilai < k.tidakHadir.target ? 'tercapai' : 'belum tercapai'}`}
              />
              <Target
                nama="Task ID BPJS terkirim"
                nilai={`${desimal(k.taskBpjs.nilai)}%`}
                lebar={k.taskBpjs.nilai}
                garis={k.taskBpjs.target}
                tercapai={k.taskBpjs.nilai >= k.taskBpjs.target}
                ket={`Target ≥ ${k.taskBpjs.target}%, termasuk yang terkirim lewat kirim ulang`}
              />
            </section>

            <section className="panel px-[18px] py-4" aria-label={hariIni ? 'Check-in per jam' : 'Kunjungan per hari'}>
              <h2 className="judul-panel">
                {hariIni ? 'Check-in per jam hari ini' : 'Kunjungan per hari'}
                <span className="num">
                  {angka(data.total.kunjungan)} kunjungan · {angka(data.total.pendaftaran)} pendaftaran
                </span>
              </h2>
              <Kolom
                tinggi={220}
                langkah={hariIni ? 20 : 100}
                data={data.deret.map((d) => ({
                  label: d.label,
                  n: d.n,
                  lemah: d.tutup,
                  tip: hariIni ? `${d.n} check-in pukul ${d.label}.00` : d.tutup ? `Tutup · ${namaHari(d.tanggal!)}` : `${angka(d.n)} kunjungan · ${namaHari(d.tanggal!)}`,
                }))}
              />
              <div className="label-x" aria-hidden="true">
                {data.deret.map((d, i) => (
                  <span key={i}>{hariIni ? d.label : data.deret.length > 10 ? (d.label === 'Sen' ? Number(d.tanggal!.slice(8)) : '') : d.label}</span>
                ))}
              </div>
              <p className="m-0 mt-[10px] text-[12.5px] font-semibold text-tinta-3">
                {hariIni ? 'Jam check-in di kiosk atau loket sampai jam demo sekarang.' : 'Poli tutup hari Minggu. Arahkan kursor atau fokus ke batang untuk angka harian.'}
              </p>
            </section>
          </div>

          <div className="grid items-start gap-4 md:grid-cols-2 xl:grid-cols-3">
            <section className="panel px-[18px] py-4">
              <h2 className="judul-panel">
                Kunjungan per poli <span>8 poli terbanyak + lainnya</span>
              </h2>
              <Batang data={data.perPoli} termal />
            </section>
            <section className="panel px-[18px] py-4">
              <h2 className="judul-panel">Penjamin &amp; sumber daftar</h2>
              <div className="sub-lap">Penjamin</div>
              <Batang data={data.penjamin} />
              <div className="sub-lap mt-[14px]">Sumber daftar · online = aplikasi + web</div>
              <Batang data={data.sumber} />
            </section>
            <section className="panel px-[18px] py-4">
              <h2 className="judul-panel">
                Lama tunggu di admisi <span>menit</span>
              </h2>
              {data.tungguAdmisi.length ? (
                <>
                  <Kolom tinggi={150} langkah={hariIni ? 20 : 500} data={data.tungguAdmisi.map((d) => ({ label: d.label, n: d.n, tip: `${angka(d.n)} pasien menunggu ${d.label} mnt` }))} />
                  <div className="label-x" aria-hidden="true">
                    {data.tungguAdmisi.map((d) => (
                      <span key={d.label}>{d.label}</span>
                    ))}
                  </div>
                  <p className="m-0 mt-2 text-[12.5px] font-semibold text-tinta-3">Pasien online langsung check-in di kiosk, dihitung 0 menit.</p>
                </>
              ) : (
                <p className="m-0 text-[14px] text-tinta-3">Belum ada antrean loket di periode ini.</p>
              )}
              <h2 className="judul-panel mt-[18px]">
                Kepuasan pasien{' '}
                <span className="num">
                  {angka(data.survei.n)} ulasan{data.survei.n ? ` · rata-rata ${desimal(data.survei.rata)}` : ''}
                </span>
              </h2>
              {data.survei.n ? (
                <>
                  {data.survei.bintang.map((b) => (
                    <div key={b.nilai} className="grid grid-cols-[40px_minmax(0,1fr)_44px] items-center gap-2 py-[3px] text-[13px] font-bold text-tinta-2">
                      <span className="inline-flex items-center gap-[3px]">
                        {b.nilai}
                        <Ikon nama="bintang" className="h-[13px] w-[13px] fill-navy text-navy" aria-label="bintang" />
                      </span>
                      <span className="h-[10px] overflow-hidden rounded-full bg-batal" aria-hidden="true">
                        <i className="block h-full rounded-full bg-navy" style={{ width: `${(b.n / Math.max(1, ...data.survei.bintang.map((x) => x.n))) * 100}%` }} />
                      </span>
                      <b className="num text-right">{angka(b.n)}</b>
                    </div>
                  ))}
                  {data.survei.kutipan && (
                    <blockquote className="m-0 mt-[10px] border-t border-garis pt-[10px] text-[14px] text-tinta-2">
                      “{data.survei.kutipan.teks}”
                      <small className="mt-1 block font-bold text-tinta-3">
                        {data.survei.kutipan.poli ? `Poli ${data.survei.kutipan.poli} · ` : ''}bintang {data.survei.kutipan.nilai}
                      </small>
                    </blockquote>
                  )}
                </>
              ) : (
                <p className="m-0 text-[14px] text-tinta-3">Belum ada ulasan di periode ini.</p>
              )}
            </section>
          </div>

          <section className="panel overflow-x-auto px-[14px] py-[10px]">
            <h2 className="judul-panel mx-[6px] mt-[6px]">
              Per dokter <span>urut menurut jumlah kunjungan</span>
            </h2>
            <table className="tabel min-w-[760px]">
              <thead>
                <tr>
                  <th scope="col">Dokter</th>
                  <th scope="col">Poli</th>
                  <th scope="col" className="!text-right">Kunjungan</th>
                  <th scope="col" className="!text-right">Online</th>
                  <th scope="col" className="!text-right">Tunggu di poli</th>
                  <th scope="col" className="!text-right">Tidak hadir</th>
                  <th scope="col" className="!text-right">Kepuasan</th>
                </tr>
              </thead>
              <tbody>
                {data.perDokter.map((d) => (
                  <tr key={d.nama}>
                    <td className="font-bold text-tinta">{d.nama}</td>
                    <td className="text-tinta-2">{d.poli}</td>
                    <td className="text-right">{angka(d.kunjungan)}</td>
                    <td className="text-right">{desimal(d.onlinePersen)}%</td>
                    <td className="text-right">{d.tungguPoliMenit} mnt</td>
                    <td className="text-right">{desimal(d.tidakHadirPersen)}%</td>
                    <td className="text-right">
                      {d.kepuasan === null ? (
                        '–'
                      ) : (
                        <span className="inline-flex items-center gap-1">
                          {desimal(d.kepuasan)}
                          <Ikon nama="bintang" className="h-[13px] w-[13px] fill-navy text-navy" aria-label="bintang" />
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!data.perDokter.length && <p className="m-2 text-[14px] text-tinta-3">Belum ada kunjungan di periode ini.</p>}
          </section>
        </>
      )}
    </>
  );
}
