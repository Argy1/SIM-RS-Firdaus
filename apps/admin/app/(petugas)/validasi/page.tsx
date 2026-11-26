'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { Ikon, Memuat, Pesan } from '@firdaus/ui';
import { BilahAtas } from '@/components/kerangka';
import { useSnackbar } from '@/components/penyedia';
import { api, DASAR_API, pesanGalat } from '@/lib/api';
import { jamWib } from '@/lib/format';
import { useRealtime } from '@/lib/realtime';
import type { AntreanValidasi, JenisUnit } from '@/lib/tipe';

type Hasil = AntreanValidasi['hasil'][number];
const RUANG: Record<JenisUnit, string> = { LAB: 'unit:LAB', RADIOLOGI: 'unit:RADIOLOGI', MCU: 'unit:MCU', HD: 'unit:HD', REHAB: 'unit:REHAB' };

/** Meja validasi dokter penanggung jawab: hasil yang diunggah unit, satu klik untuk terbit ke HP pasien. */
export default function HalamanValidasi() {
  const snack = useSnackbar();
  const [data, setData] = useState<AntreanValidasi | null>(null);
  const [galat, setGalat] = useState<string | null>(null);
  const [pilihId, setPilihId] = useState<string | null>(null);
  const [catatan, setCatatan] = useState('');
  const [kembali, setKembali] = useState<string | null>(null);
  const [sibuk, setSibuk] = useState<string | null>(null);

  const muat = useCallback(async () => {
    try {
      const d = await api<AntreanValidasi>('/admin/penunjang/validasi');
      setData(d);
      setGalat(null);
      setPilihId((id) => (id && d.hasil.some((h) => h.id === id) ? id : (d.hasil[0]?.id ?? null)));
    } catch (e) {
      setGalat(pesanGalat(e));
    }
  }, []);
  useEffect(() => {
    muat();
  }, [muat]);

  const ruang = useMemo(() => [...new Set((data?.hasil ?? []).map((h) => RUANG[h.jenis]))].concat(data?.hasil.length ? [] : ['unit:LAB']), [data]);
  useRealtime(ruang, () => muat(), ['penunjang']);

  const h = data?.hasil.find((x) => x.id === pilihId) ?? null;
  useEffect(() => {
    setCatatan('');
    setKembali(null);
  }, [pilihId]);

  async function validasi(x: Hasil) {
    setSibuk('validasi');
    try {
      await api(`/admin/penunjang/hasil/${x.id}/validasi`, { body: catatan.trim() ? { catatanDokter: catatan.trim() } : {} });
      snack({ pesan: `${x.nomor} terbit di akun ${x.pasien.nama}. WhatsApp terkirim.` });
      await muat();
    } catch (e) {
      snack({ pesan: pesanGalat(e), jenis: 'galat' });
    } finally {
      setSibuk(null);
    }
  }

  async function kembalikan(x: Hasil) {
    if (!kembali || kembali.trim().length < 3) return;
    setSibuk('kembali');
    try {
      await api(`/admin/penunjang/hasil/${x.id}/kembalikan`, { body: { alasan: kembali.trim() } });
      snack({ pesan: `${x.nomor} dikembalikan ke petugas unit.` });
      await muat();
    } catch (e) {
      snack({ pesan: pesanGalat(e), jenis: 'galat' });
    } finally {
      setSibuk(null);
    }
  }

  async function pratinjau(x: Hasil) {
    const tab = window.open('', '_blank');
    try {
      const t = await api<{ url: string }>(`/admin/penunjang/hasil/${x.id}/tautan`);
      if (tab) tab.location.href = DASAR_API + t.url;
    } catch (e) {
      tab?.close();
      snack({ pesan: pesanGalat(e), jenis: 'galat' });
    }
  }

  return (
    <>
      <BilahAtas judul="Validasi hasil">
        {data && (
          <span className="chip chip-pilih" aria-live="polite">
            Menunggu · <span className="num">{data.jumlah}</span>
          </span>
        )}
      </BilahAtas>
      {galat && <Pesan>{galat}</Pesan>}
      {!data && !galat && <Memuat teks="Memuat hasil yang menunggu validasi…" />}
      {data && !data.hasil.length && (
        <div className="panel px-6 py-10 text-center">
          <p className="m-0 text-[18px] font-extrabold text-navy-900">Tidak ada hasil yang menunggu</p>
          <p className="m-0 mt-1 text-tinta-2">Hasil baru dari unit muncul di sini otomatis.</p>
        </div>
      )}
      {data && h && (
        <div className="grid min-h-0 flex-1 items-start gap-4 lg:grid-cols-[280px_minmax(0,1fr)]">
          <ul className="m-0 flex list-none flex-col gap-[10px] p-0" aria-label="Hasil menunggu validasi">
            {data.hasil.map((x) => (
              <li key={x.id}>
                <button type="button" className={`stub ${x.id === pilihId ? 'terbuka' : ''}`} aria-current={x.id === pilihId ? 'true' : undefined} onClick={() => setPilihId(x.id)}>
                  <div className="r1">
                    <span className="no">{x.nomor}</span>
                    <i aria-hidden="true" />
                    <span className="w">{jamWib(x.diunggahPada)}</span>
                  </div>
                  <div className="nm">
                    {x.pasien.nama} · {x.pasien.umur} th
                  </div>
                  <div className="mt">
                    <span>{x.judul}</span>
                    {x.luarNormal > 0 ? <span className="st st-merah">{x.luarNormal} di luar normal</span> : <span>{x.nilai?.length ? 'normal' : 'kesan'}</span>}
                  </div>
                </button>
              </li>
            ))}
          </ul>

          <section className="panel flex min-w-0 flex-col gap-4 px-5 py-[18px]" aria-label={`Hasil ${h.nomor}`}>
            <div>
              <h2 className="m-0 text-[20px] font-extrabold text-navy-900">
                {h.pasien.nama} · {h.nomor}
              </h2>
              <p className="m-0 text-[14px] text-tinta-2">
                {h.judul}
                {h.pengantar ? ` · pengantar ${h.pengantar}` : ''}
                {h.diperiksaPada ? ` · diperiksa ${jamWib(h.diperiksaPada)}` : ''} · diunggah {h.diunggahOleh?.split(',')[0] ?? 'petugas'} {jamWib(h.diunggahPada)}
              </p>
            </div>
            {h.nilai && h.nilai.length > 0 && (
              <table className="tabel">
                <thead>
                  <tr>
                    <th scope="col">Pemeriksaan</th>
                    <th scope="col">Hasil</th>
                    <th scope="col">Rujukan</th>
                  </tr>
                </thead>
                <tbody>
                  {h.nilai.map((n) => (
                    <tr key={n.nama}>
                      <td>{n.nama}</td>
                      <td className={n.tanda ? 'whitespace-nowrap font-extrabold text-merah' : ''}>
                        {n.hasil} {n.satuan}
                        {n.tanda && <span className="tanda ml-2">{n.tanda === 'TINGGI' ? 'tinggi' : 'rendah'}</span>}
                      </td>
                      <td>{n.rujukan ?? '–'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
            {h.kesan && (
              <div className="rounded-[12px] bg-layar px-4 py-3">
                <div className="label mb-1">Kesan</div>
                <p className="m-0 text-[15px]">{h.kesan}</p>
              </div>
            )}
            <div className="grid grid-cols-[22px_1fr_auto] items-center gap-[10px] rounded-[10px] bg-layar py-2 pl-3 pr-2 text-[12px] text-tinta-3 shadow-[inset_0_0_0_1px_#D3D9E2]">
              <Ikon nama="dok" className="h-5 w-5 text-navy" />
              <div>
                <b className="block text-[13px] text-tinta">{h.namaFile}</b>
                PDF dari unit {h.unit.replace('Radiologi · ', 'radiologi ')}
              </div>
              <button type="button" className="tombol tombol-teks !min-h-9" onClick={() => pratinjau(h)}>
                Pratinjau
              </button>
            </div>
            <label className="field">
              <textarea className="kotak !min-h-[80px]" value={catatan} onChange={(e) => setCatatan(e.target.value)} maxLength={500} placeholder="mis. Disarankan kontrol ke Poli Penyakit Dalam." />
              <span className="label-field">Catatan dokter untuk pasien (opsional)</span>
            </label>
            {kembali !== null && (
              <label className="field">
                <input className="kotak" value={kembali} onChange={(e) => setKembali(e.target.value)} maxLength={300} placeholder="Yang perlu diperbaiki petugas unit" autoFocus />
                <span className="label-field">Alasan dikembalikan</span>
              </label>
            )}
            <div className="mt-auto flex flex-wrap gap-[10px]">
              <button type="button" className="tombol tombol-isi !min-h-14 !rounded-[28px] !px-7 !text-[17px] !font-extrabold" disabled={sibuk !== null} onClick={() => validasi(h)}>
                <Ikon nama="centang" />
                {sibuk === 'validasi' ? 'Menerbitkan…' : 'Validasi & terbitkan'}
              </button>
              {kembali === null ? (
                <button type="button" className="tombol tombol-tonal" disabled={sibuk !== null} onClick={() => setKembali('')}>
                  Kembalikan ke petugas
                </button>
              ) : (
                <button type="button" className="tombol tombol-tonal" disabled={sibuk !== null || kembali.trim().length < 3} onClick={() => kembalikan(h)}>
                  {sibuk === 'kembali' ? 'Mengembalikan…' : 'Kirim kembali'}
                </button>
              )}
            </div>
            <p className="m-0 text-[13px] text-tinta-3">Setelah divalidasi, hasil terbit di akun pasien dan WhatsApp terkirim. Cap ke-4 dan ke-5 tampil di karcis pasien.</p>
          </section>
        </div>
      )}
    </>
  );
}
