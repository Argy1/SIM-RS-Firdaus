'use client';

import { useCallback, useEffect, useState } from 'react';
import { Ikon, Memuat, Pesan } from '@firdaus/ui';
import { BilahAtas } from '@/components/kerangka';
import { useSesi } from '@/components/penyedia';
import { api, pesanGalat } from '@/lib/api';
import { jamWib } from '@/lib/format';

type StatusAdapter = {
  id: string;
  nama: string;
  keterangan: string;
  mode: string;
  keadaan: 'NORMAL' | 'GANGGUAN' | 'PULIH';
  panggilan24Jam: { berhasil: number; gagal: number };
  rataDurasiMs: number;
  panggilanTerakhir: string | null;
  tigaTerakhir: ('BERHASIL' | 'GAGAL')[];
  galatTerakhir: { waktu: string; pesan: string | null } | null;
  gangguanSampai: string | null;
  gangguanTerakhir: { mulai: string; sampai: string } | null;
  antreKirimUlang: number;
  perluTindakan: number;
};
type Log = { id: string; adapter: string; operasi: string; status: 'BERHASIL' | 'GAGAL'; pesanGalat: string | null; durasiMs: number; percobaanKe: number; waktu: string; request: unknown; response: unknown };
type Tugas = { kunci: string; nama: string; keterangan: string; jadwal: string; terakhir: { mulai: string; berhasil: boolean; hasil: string } | null; kerjaTerakhir: { mulai: string; berhasil: boolean; hasil: string } | null };
type Ulang = { id: string; adapter: string; operasi: string; status: string; percobaan: number; berikutnyaPada: string; galatTerakhir: string | null; kodeBooking: string | null; dibuatPada: string };
type Uji = { berhasil: boolean; durasiMs: number; mode: string; waktu: string; oleh: string; pesan: string };
type Tab = 'sistem' | 'tugas' | 'log';

const detik = (iso: string) => new Intl.DateTimeFormat('id-ID', { timeZone: 'Asia/Jakarta', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false }).format(new Date(iso)).replace(/:/g, '.');
const angka = (n: number) => n.toLocaleString('id-ID');
const UTAMA = 'ANTREAN_BPJS';

function Keadaan({ a }: { a: StatusAdapter }) {
  if (a.keadaan === 'GANGGUAN')
    return (
      <span className="st st-merah">
        <Ikon nama="peringatan" />
        Gangguan{a.antreKirimUlang ? ` · antre ${a.antreKirimUlang}` : ''}
        {a.perluTindakan ? ` · ${a.perluTindakan} perlu tindakan` : ''}
      </span>
    );
  if (a.keadaan === 'PULIH')
    return (
      <span className="st st-hijau">
        <Ikon nama="centang" />
        Pulih{a.panggilanTerakhir ? ` ${jamWib(a.panggilanTerakhir)}` : ''}
      </span>
    );
  return (
    <span className="st st-hijau">
      <Ikon nama="centang" />
      Normal
    </span>
  );
}

function Pips({ urut }: { urut: ('BERHASIL' | 'GAGAL')[] }) {
  const isi = [...Array(Math.max(0, 3 - urut.length)).fill(null), ...urut];
  return (
    <span className="pips-ulang" aria-label={`Tiga panggilan terakhir: ${urut.map((u) => (u === 'GAGAL' ? 'gagal' : 'berhasil')).join(', ') || 'belum ada'}`}>
      {isi.map((u, i) => (
        <i key={i} className={u === 'GAGAL' ? 'gagal' : u === 'BERHASIL' ? 'ok' : ''} />
      ))}
    </span>
  );
}

/** Status setiap jalur integrasi, gangguan & kirim ulang, uji koneksi, tugas terjadwal, log. */
export default function HalamanIntegrasi() {
  const { sesi } = useSesi();
  const bolehGanggu = sesi?.petugas.peran === 'IT' || sesi?.petugas.peran === 'SUPERADMIN';
  const [tab, setTab] = useState<Tab>('sistem');
  const [data, setData] = useState<StatusAdapter[] | null>(null);
  const [galat, setGalat] = useState<string | null>(null);
  const [pilih, setPilih] = useState<string>(UTAMA);
  const [log, setLog] = useState<Log[] | null>(null);
  const [logPilih, setLogPilih] = useState<string | null>(null);
  const [uji, setUji] = useState<(Uji & { adapter: string }) | null>(null);
  const [menguji, setMenguji] = useState<string | null>(null);
  const [tugas, setTugas] = useState<Tugas[] | null>(null);
  const [ulang, setUlang] = useState<Ulang[]>([]);
  const [ganggu, setGanggu] = useState({ adapter: UTAMA, menit: 5 });
  const [sibuk, setSibuk] = useState(false);

  const muat = useCallback(async () => {
    try {
      const [s, l, u] = await Promise.all([
        api<StatusAdapter[]>('/integrasi/status'),
        api<Log[]>(`/integrasi/log?adapter=${pilih}&take=${tab === 'log' ? 100 : 12}`),
        api<Ulang[]>('/integrasi/kirim-ulang'),
      ]);
      setData(s);
      setLog(l);
      setUlang(u);
      if (tab === 'tugas') setTugas(await api<Tugas[]>('/integrasi/tugas'));
      setGalat(null);
    } catch (e) {
      setGalat(pesanGalat(e));
    }
  }, [pilih, tab]);

  useEffect(() => {
    muat();
    const t = setInterval(muat, 5000);
    return () => clearInterval(t);
  }, [muat]);

  const jalankanUji = async (adapter: string) => {
    setMenguji(adapter);
    try {
      setUji({ ...(await api<Uji>(`/integrasi/${adapter}/uji`, { body: {} })), adapter });
      setPilih(adapter);
      await muat();
    } catch (e) {
      setGalat(pesanGalat(e));
    } finally {
      setMenguji(null);
    }
  };
  const aksi = async (kerja: () => Promise<unknown>) => {
    setSibuk(true);
    try {
      await kerja();
      await muat();
    } catch (e) {
      setGalat(pesanGalat(e));
    } finally {
      setSibuk(false);
    }
  };

  const terpilih = data?.find((a) => a.id === pilih);
  const gangguanAktif = data?.find((a) => a.gangguanSampai);
  const logDetail = log?.find((l) => l.id === logPilih) ?? null;

  return (
    <>
      <BilahAtas judul="Integrasi">
        <span className="text-[15px] text-tinta-2">Panggilan ke sistem luar dalam 24 jam terakhir · diperbarui tiap 5 detik</span>
      </BilahAtas>
      <div className="flex flex-wrap gap-2" role="tablist" aria-label="Bagian integrasi">
        {(
          [
            ['sistem', 'Sistem luar'],
            ['tugas', 'Tugas terjadwal'],
            ['log', 'Log'],
          ] as [Tab, string][]
        ).map(([t, l]) => (
          <button key={t} type="button" role="tab" aria-selected={tab === t} className={`chip ${tab === t ? 'chip-pilih' : ''}`} onClick={() => setTab(t)}>
            {l}
          </button>
        ))}
      </div>
      {galat && <Pesan>{galat}</Pesan>}
      {!data && !galat && <Memuat />}

      {data && tab === 'sistem' && (
        <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_360px]">
          <div className="flex min-w-0 flex-col gap-4">
            <section className="panel overflow-x-auto px-[14px] py-2">
              <table className="tabel min-w-[760px]">
                <thead>
                  <tr>
                    <th scope="col">Sistem</th>
                    <th scope="col">Mode</th>
                    <th scope="col" className="!text-right">Berhasil</th>
                    <th scope="col" className="!text-right">Gagal</th>
                    <th scope="col" className="!text-right">Rata-rata</th>
                    <th scope="col">Status</th>
                    <th scope="col">
                      <span className="sr-only">Tindakan</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {data.map((a) => (
                    <tr key={a.id} className={a.keadaan === 'GANGGUAN' ? 'bg-[#FDF6F5]' : a.id === pilih ? 'bg-navy-tipis' : ''}>
                      <td>
                        <b className="block text-[15px]">{a.nama}</b>
                        <span className="flex items-center gap-2 text-[13px] text-tinta-3">
                          {a.keterangan} <Pips urut={a.tigaTerakhir} />
                        </span>
                      </td>
                      <td>
                        <span className={`st ${a.mode === 'simulasi' ? 'st-navy' : 'st-wadah'}`}>{a.mode === 'simulasi' ? 'Simulasi' : 'Asli'}</span>
                      </td>
                      <td className="text-right">{angka(a.panggilan24Jam.berhasil)}</td>
                      <td className={`text-right ${a.panggilan24Jam.gagal ? 'font-extrabold text-merah' : ''}`}>{a.panggilan24Jam.gagal}</td>
                      <td className="text-right">{a.rataDurasiMs ? `${a.rataDurasiMs} ms` : '–'}</td>
                      <td>
                        <Keadaan a={a} />
                        {a.gangguanSampai && <small className="mt-1 block text-[12px] font-bold text-merah">Simulasi sampai {jamWib(a.gangguanSampai)}</small>}
                      </td>
                      <td className="whitespace-nowrap text-right">
                        <button type="button" className="tombol tombol-garis !min-h-9 !px-[14px] !text-[13px]" disabled={menguji === a.id} onClick={() => jalankanUji(a.id)}>
                          {menguji === a.id ? 'Menguji…' : 'Uji'}
                        </button>{' '}
                        <button
                          type="button"
                          className={`tombol !min-h-9 !px-[14px] !text-[13px] ${a.id === pilih ? 'tombol-tonal' : 'tombol-teks'}`}
                          onClick={() => {
                            setPilih(a.id);
                            setLogPilih(null);
                          }}
                          aria-pressed={a.id === pilih}
                        >
                          Log
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>

            {ulang.length > 0 && (
              <section className="panel px-[18px] py-4" aria-label="Antrean kirim ulang">
                <h2 className="judul-panel">
                  Antrean kirim ulang <span>30 detik, 1 menit, lalu tiap 2 menit · lewat 1 jam perlu tindakan</span>
                </h2>
                <ul className="m-0 list-none p-0">
                  {ulang.slice(0, 8).map((u) => (
                    <li key={u.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 border-b border-[#EEF0F3] py-2 text-[13.5px] last:border-0">
                      <span className="min-w-0">
                        <b className="text-tinta">{data.find((a) => a.id === u.adapter)?.nama ?? u.adapter}</b> · {u.operasi}
                        {u.kodeBooking ? ` · ${u.kodeBooking}` : ''}
                        <small className="block truncate text-[12.5px] text-tinta-3">
                          {u.percobaan} kali dicoba ulang · {u.status === 'ANTRE' ? `berikutnya ${detik(u.berikutnyaPada)}` : 'perlu tindakan'} · {u.galatTerakhir}
                        </small>
                      </span>
                      {u.status === 'PERLU_TINDAKAN' && bolehGanggu ? (
                        <button type="button" className="tombol tombol-tonal !min-h-9 !px-[14px] !text-[13px]" disabled={sibuk} onClick={() => aksi(() => api(`/integrasi/kirim-ulang/${u.id}`, { body: {} }))}>
                          Kirim ulang
                        </button>
                      ) : (
                        <span className={`st ${u.status === 'ANTRE' ? 'st-merah' : 'st-amber'}`}>{u.status === 'ANTRE' ? 'Antre' : 'Perlu tindakan'}</span>
                      )}
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {bolehGanggu && (
              <section className="panel flex flex-col gap-2 px-[18px] py-4" aria-label="Simulasi gangguan">
                <h2 className="judul-panel">
                  Simulasikan gangguan <span>khusus demo · IT &amp; superadmin</span>
                </h2>
                <p className="m-0 max-w-[68ch] text-[14px] text-tinta-2">
                  Selama gangguan, panggilan ke sistem yang dipilih dijawab galat 503 dan masuk antrean kirim ulang. Pasien tetap bisa mendaftar. Gangguan berhenti sendiri setelah waktunya habis.
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    className="h-10 rounded-[8px] bg-white px-3 text-[14px] font-bold text-tinta-2 shadow-[inset_0_0_0_1px_var(--color-outline-chip)]"
                    value={ganggu.adapter}
                    onChange={(e) => setGanggu({ ...ganggu, adapter: e.target.value })}
                    aria-label="Sistem yang diganggu"
                  >
                    {data.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.nama}
                      </option>
                    ))}
                  </select>
                  <div className="segmen" role="group" aria-label="Lama gangguan">
                    {[2, 5, 10].map((m) => (
                      <button key={m} type="button" aria-pressed={ganggu.menit === m} onClick={() => setGanggu({ ...ganggu, menit: m })}>
                        {m} menit
                      </button>
                    ))}
                  </div>
                  <button type="button" className="tombol tombol-isi !min-h-10 !px-4 !text-[14px]" disabled={sibuk} onClick={() => aksi(() => api('/integrasi/gangguan', { body: ganggu }))}>
                    <Ikon nama="petir" />
                    Mulai gangguan
                  </button>
                  {gangguanAktif && (
                    <button type="button" className="tombol tombol-garis !min-h-10 !px-4 !text-[14px]" disabled={sibuk} onClick={() => aksi(() => api(`/integrasi/gangguan/${gangguanAktif.id}`, { method: 'DELETE' }))}>
                      Hentikan gangguan {gangguanAktif.nama}
                    </button>
                  )}
                </div>
                {(() => {
                  const t = data
                    .filter((a) => a.gangguanTerakhir)
                    .sort((x, y) => new Date(y.gangguanTerakhir!.mulai).getTime() - new Date(x.gangguanTerakhir!.mulai).getTime())[0];
                  return t ? (
                    <div className="baris max-w-[520px] !text-[14px]">
                      <span>Gangguan terakhir</span>
                      <i />
                      <b className="num">
                        {t.nama} · {jamWib(t.gangguanTerakhir!.mulai)}–{jamWib(t.gangguanTerakhir!.sampai)}
                      </b>
                    </div>
                  ) : null;
                })()}
              </section>
            )}
          </div>

          <div className="flex min-w-0 flex-col gap-4">
            <section className="panel px-4 py-[14px]" aria-label={`Log ${terpilih?.nama ?? ''}`}>
              <h2 className="judul-panel">Log {terpilih?.nama}</h2>
              {!log?.length && <p className="m-0 text-[14px] text-tinta-3">Belum ada panggilan.</p>}
              <ul className="m-0 list-none p-0">
                {log?.map((l) => (
                  <li key={l.id}>
                    <button
                      type="button"
                      onClick={() => setLogPilih(logPilih === l.id ? null : l.id)}
                      aria-expanded={logPilih === l.id}
                      className={`grid w-full grid-cols-[68px_minmax(0,1fr)_auto] items-center gap-2 border-b border-[#EEF0F3] py-2 text-left text-[13px] text-tinta-2 hover:bg-navy-tipis ${logPilih === l.id ? 'bg-navy-tipis' : ''}`}
                    >
                      <span className="num font-extrabold text-tinta">{detik(l.waktu)}</span>
                      <span className="truncate">
                        <b className="font-bold text-tinta">{l.operasi}</b>
                        {l.percobaanKe > 1 ? ` · percobaan ${l.percobaanKe}` : ''}
                      </span>
                      <span className={`st ${l.status === 'BERHASIL' ? 'st-hijau' : 'st-merah'}`}>{l.status === 'BERHASIL' ? '200' : /503/.test(l.pesanGalat ?? '') ? '503' : 'Gagal'}</span>
                    </button>
                  </li>
                ))}
              </ul>
              {logDetail && (
                <pre className="json mt-[10px]">
                  {`→ ${JSON.stringify(logDetail.request, null, 1)}\n← ${logDetail.status === 'BERHASIL' ? JSON.stringify(logDetail.response ?? { metadata: { code: 200, message: 'Ok.' } }, null, 1) : logDetail.pesanGalat}\n${logDetail.durasiMs} ms`}
                </pre>
              )}
            </section>

            {uji && (
              <div className="karcis-bayang">
                <div className="karcis !px-[18px] !pb-[22px] !pt-[18px]">
                  <div className="kop mb-2">Uji koneksi · {data.find((a) => a.id === uji.adapter)?.nama}</div>
                  <div className="baris !text-[15px]">
                    <span>Hasil</span>
                    <i />
                    <b className={uji.berhasil ? 'text-hijau' : 'text-merah'}>{uji.berhasil ? 'Tersambung' : 'Gagal'}</b>
                  </div>
                  {!uji.berhasil && <p className="m-0 mb-1 text-[13px] text-merah">{uji.pesan}</p>}
                  <div className="baris !text-[15px]">
                    <span>Waktu jawab</span>
                    <i />
                    <b className="num">{uji.durasiMs} ms</b>
                  </div>
                  <div className="baris !text-[15px]">
                    <span>Mode</span>
                    <i />
                    <b>{uji.mode === 'simulasi' ? 'Simulasi' : 'Asli'}</b>
                  </div>
                  <div className="baris !text-[15px]">
                    <span>Diuji</span>
                    <i />
                    <b className="num">
                      {jamWib(uji.waktu)} · {uji.oleh}
                    </b>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {data && tab === 'tugas' && (
        <section className="panel overflow-x-auto px-[14px] py-2">
          {!tugas && <Memuat />}
          {tugas && (
            <table className="tabel min-w-[720px]">
              <thead>
                <tr>
                  <th scope="col">Tugas</th>
                  <th scope="col">Jadwal</th>
                  <th scope="col">Jalan terakhir</th>
                  <th scope="col">Hasil</th>
                  <th scope="col">Terakhir mengerjakan sesuatu</th>
                </tr>
              </thead>
              <tbody>
                {tugas.map((t) => (
                  <tr key={t.kunci}>
                    <td>
                      <b className="block text-[15px]">{t.nama}</b>
                      <span className="text-[13px] text-tinta-3">{t.keterangan}</span>
                    </td>
                    <td>{t.jadwal}</td>
                    <td>{t.terakhir ? detik(t.terakhir.mulai) : 'belum sejak server menyala'}</td>
                    <td>
                      {t.terakhir ? (
                        <span className={`st ${t.terakhir.berhasil ? 'st-hijau' : 'st-merah'}`}>
                          <Ikon nama={t.terakhir.berhasil ? 'centang' : 'peringatan'} />
                          {t.terakhir.hasil}
                        </span>
                      ) : (
                        <span className="st st-abu">Menunggu jadwal</span>
                      )}
                    </td>
                    <td className="text-[13px] text-tinta-2">{t.kerjaTerakhir ? `${detik(t.kerjaTerakhir.mulai)} · ${t.kerjaTerakhir.hasil}` : '–'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          <p className="m-1 mb-2 text-[13px] text-tinta-3">Tugas berjalan di dalam API. Bila server mati semalam, tugas harian dijalankan lagi saat server menyala.</p>
        </section>
      )}

      {data && tab === 'log' && (
        <section className="panel overflow-x-auto px-[14px] py-2">
          <div className="flex flex-wrap gap-2 py-2">
            {data.map((a) => (
              <button key={a.id} type="button" aria-pressed={a.id === pilih} className={`chip !h-8 !text-[13px] ${a.id === pilih ? 'chip-pilih' : ''}`} onClick={() => setPilih(a.id)}>
                {a.nama}
              </button>
            ))}
          </div>
          <table className="tabel min-w-[760px]">
            <thead>
              <tr>
                <th scope="col">Waktu</th>
                <th scope="col">Operasi</th>
                <th scope="col">Percobaan</th>
                <th scope="col">Hasil</th>
                <th scope="col" className="!text-right">Durasi</th>
              </tr>
            </thead>
            <tbody>
              {log?.map((l) => (
                <tr key={l.id}>
                  <td className="num">{detik(l.waktu)}</td>
                  <td>{l.operasi}</td>
                  <td>{l.percobaanKe}</td>
                  <td>
                    <span className={`st ${l.status === 'BERHASIL' ? 'st-hijau' : 'st-merah'}`}>{l.status === 'BERHASIL' ? 'Berhasil' : l.pesanGalat ?? 'Gagal'}</span>
                  </td>
                  <td className="text-right">{l.durasiMs} ms</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}
    </>
  );
}
