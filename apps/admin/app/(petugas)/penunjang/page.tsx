'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Ikon, Memuat, Pesan } from '@firdaus/ui';
import { BilahAtas } from '@/components/kerangka';
import { useSesi, useSnackbar } from '@/components/penyedia';
import { api, pesanGalat, unggah } from '@/lib/api';
import { jam, jamWib } from '@/lib/format';
import { useRealtime } from '@/lib/realtime';
import type { JenisUnit, NilaiHasil, PapanUnit, StubUnit } from '@/lib/tipe';
import { useJamServer } from '@/lib/waktu';

const JENIS: { kode: JenisUnit; label: string }[] = [
  { kode: 'LAB', label: 'Lab' },
  { kode: 'RADIOLOGI', label: 'Radiologi & CT' },
  { kode: 'MCU', label: 'MCU' },
  { kode: 'HD', label: 'HD' },
  { kode: 'REHAB', label: 'Rehab' },
];
const JUDUL: Record<JenisUnit, string> = { LAB: 'Laboratorium hari ini', RADIOLOGI: 'Radiologi hari ini', MCU: 'MCU hari ini', HD: 'Hemodialisa hari ini', REHAB: 'Rehab medik hari ini' };
const DENGAN_HASIL: JenisUnit[] = ['LAB', 'RADIOLOGI', 'MCU'];
const SHIFT: Record<string, string> = { '06:00': 'Shift 1 · 06.00', '11:00': 'Shift 2 · 11.00', '16:00': 'Shift 3 · 16.00' };

type Aksi = 'hadir' | 'mulai' | 'selesai' | 'tidak-hadir';
const AKSI: Partial<Record<StubUnit['status'], { aksi: Aksi; label: string }[]>> = {
  TERJADWAL: [
    { aksi: 'hadir', label: 'Hadir' },
    { aksi: 'tidak-hadir', label: 'Tidak hadir' },
  ],
  CHECK_IN: [
    { aksi: 'mulai', label: 'Mulai periksa' },
    { aksi: 'tidak-hadir', label: 'Tidak hadir' },
  ],
  DILAYANI: [{ aksi: 'selesai', label: 'Selesai' }],
};

const lajurDari = (s: StubUnit['status']) =>
  s === 'TERJADWAL' || s === 'MENUNGGU_BAYAR' ? 0 : s === 'CHECK_IN' ? 1 : s === 'DIPANGGIL' || s === 'DILAYANI' ? 2 : 3;

export default function HalamanPenunjang() {
  const { sesi } = useSesi();
  const snack = useSnackbar();
  const kini = useJamServer(30_000);
  const [jenisSaya, setJenisSaya] = useState<JenisUnit | null | undefined>(undefined);
  const [jenis, setJenis] = useState<JenisUnit | null>(null);
  const [papan, setPapan] = useState<PapanUnit | null>(null);
  const [galat, setGalat] = useState<string | null>(null);
  const [terbuka, setTerbuka] = useState<string | null>(null);
  const [unggahKode, setUnggahKode] = useState<string | null>(null);
  const [shift, setShift] = useState<string | null>(null);
  const [sibuk, setSibuk] = useState<string | null>(null);
  const [awalJam, setAwalJam] = useState<number | null>(null);

  useEffect(() => {
    api<{ jenis: JenisUnit | null }>('/admin/penunjang/saya')
      .then((r) => {
        setJenisSaya(r.jenis);
        setJenis(r.jenis ?? 'LAB');
      })
      .catch(() => {
        setJenisSaya(null);
        setJenis('LAB');
      });
  }, []);

  const muat = useCallback(async () => {
    if (!jenis) return;
    try {
      setPapan(await api<PapanUnit>(`/admin/penunjang/papan/${jenis}`));
      setGalat(null);
    } catch (e) {
      setGalat(pesanGalat(e));
    }
  }, [jenis]);
  useEffect(() => {
    setPapan(null);
    setTerbuka(null);
    setUnggahKode(null);
    setShift(null);
    setAwalJam(null);
    muat();
  }, [muat]);
  useRealtime(jenis ? [`unit:${jenis}`] : [], () => muat(), ['penunjang']);

  async function aksi(s: StubUnit, a: Aksi) {
    setSibuk(`${s.kodeBooking}:${a}`);
    try {
      setPapan(await api<PapanUnit>(`/admin/penunjang/booking/${s.kodeBooking}/${a}`, { body: {} }));
      setTerbuka(null);
      const teks: Record<Aksi, string> = { hadir: 'hadir', mulai: 'sedang diperiksa', selesai: 'selesai diperiksa', 'tidak-hadir': 'ditandai tidak hadir' };
      snack({ pesan: `${s.nomorAntrean} ${s.nama} ${teks[a]}.` });
      if (a === 'selesai' && jenis && DENGAN_HASIL.includes(jenis)) setUnggahKode(s.kodeBooking);
    } catch (e) {
      snack({ pesan: pesanGalat(e), jenis: 'galat' });
    } finally {
      setSibuk(null);
    }
  }

  async function putuskan(id: string, setuju: boolean) {
    setSibuk(id);
    try {
      setPapan(await api<PapanUnit>(`/admin/penunjang/tukar/${id}/${setuju ? 'setujui' : 'tolak'}`, { body: {} }));
      snack({ pesan: setuju ? 'Tukar jadwal disetujui. Pasien dikabari lewat WhatsApp.' : 'Permintaan tukar ditolak.' });
    } catch (e) {
      snack({ pesan: pesanGalat(e), jenis: 'galat' });
    } finally {
      setSibuk(null);
    }
  }

  const bisaUbah = sesi?.petugas.peran === 'PETUGAS_PENUNJANG' || sesi?.petugas.peran === 'SUPERADMIN';
  const semuaStub = useMemo(() => papan?.unit.flatMap((u) => u.slot.flatMap((s) => s.booking.map((b) => ({ ...b, jam: s.jamMulai, unit: u.kode })))) ?? [], [papan]);
  const shiftAda = jenis === 'HD' ? [...new Set(papan?.unit[0]?.slot.filter((s) => s.booking.length).map((s) => s.jamMulai) ?? [])] : [];
  const tampil = semuaStub.filter((b) => !shift || b.jam === shift);

  function stub(b: (typeof semuaStub)[number]) {
    const daftarAksi = bisaUbah ? (AKSI[b.status] ?? []) : [];
    const buka = terbuka === b.kodeBooking;
    const kelas = `stub ${b.status === 'SELESAI' || b.status === 'TIDAK_HADIR' ? 'selesai' : ''} ${buka ? 'terbuka' : ''}`;
    const kanan =
      b.hasil?.status === 'DRAF' ? (
        <span className="st st-navy">di dokter</span>
      ) : b.hasil?.status === 'TERVALIDASI' ? (
        <span className="st st-wadah">terbit</span>
      ) : b.tukar ? (
        <span className="st st-merah">minta tukar</span>
      ) : b.dikonfirmasiPada && b.status === 'TERJADWAL' ? (
        <span>konfirmasi hadir</span>
      ) : b.menungguBayar ? (
        <span className="st st-abu">belum bayar</span>
      ) : b.sesiKe ? (
        <span className="num">
          sesi {b.sesiKe}/{b.jumlahSesi}
        </span>
      ) : (
        <span>{b.penjamin}</span>
      );
    const isi = (
      <>
        <div className="r1">
          <span className="no">{b.nomorAntrean}</span>
          <i aria-hidden="true" />
          <span className="w">
            {b.status === 'SELESAI' && b.selesaiPada ? `selesai ${jamWib(b.selesaiPada)}` : b.checkInPada && b.status !== 'TERJADWAL' ? `hadir ${jamWib(b.checkInPada)}` : jenis === 'LAB' ? 'belum datang' : jam(b.jam)}
          </span>
        </div>
        <div className="nm">
          {b.nama} · {b.umur} th
        </div>
        <div className="mt">
          <span>{b.layanan}</span>
          {kanan}
        </div>
      </>
    );
    return (
      <li key={b.kodeBooking}>
        {daftarAksi.length ? (
          <button type="button" className={kelas} aria-expanded={buka} onClick={() => setTerbuka(buka ? null : b.kodeBooking)}>
            {isi}
          </button>
        ) : (
          <div className={kelas}>{isi}</div>
        )}
        {buka && (
          <div className="flex flex-wrap gap-2 px-1 pb-1 pt-2">
            {daftarAksi.map((a, i) => (
              <button key={a.aksi} type="button" className={`tombol ${i === 0 ? 'tombol-isi' : 'tombol-tonal'} !min-h-10 !px-4 !text-[14px]`} disabled={sibuk !== null} onClick={() => aksi(b, a.aksi)}>
                {sibuk === `${b.kodeBooking}:${a.aksi}` ? 'Memproses…' : a.label}
              </button>
            ))}
          </div>
        )}
      </li>
    );
  }

  const LAJUR = ['Belum datang', 'Hadir', 'Diperiksa', 'Selesai'];
  const pilihanJenis = jenisSaya ? JENIS.filter((j) => j.kode === jenisSaya) : JENIS;

  return (
    <>
      <BilahAtas judul={jenis ? JUDUL[jenis] : 'Penunjang'}>
        {pilihanJenis.length > 1 && (
          <div className="flex flex-wrap gap-2" role="group" aria-label="Pilih unit">
            {pilihanJenis.map((j) => (
              <button key={j.kode} type="button" className={`chip ${jenis === j.kode ? 'chip-pilih' : ''}`} aria-pressed={jenis === j.kode} onClick={() => setJenis(j.kode)}>
                {j.label}
              </button>
            ))}
          </div>
        )}
      </BilahAtas>
      {galat && <Pesan>{galat}</Pesan>}
      {(!papan || jenisSaya === undefined) && !galat && <Memuat teks="Memuat papan unit…" />}
      {papan && (
        <>
          <p className="m-0 text-[15px] text-tinta-2">
            {papan.tanggalTeks} · <span className="num">{papan.ringkasan.terjadwal}</span> terjadwal · <span className="num">{papan.ringkasan.hadir}</span> hadir ·{' '}
            <span className="num">{papan.ringkasan.selesai}</span> selesai
            {DENGAN_HASIL.includes(papan.jenis) && (
              <>
                {' '}
                · <span className="num">{papan.ringkasan.menungguUnggah}</span> menunggu unggah hasil
              </>
            )}
          </p>
          <div className={`grid min-h-0 flex-1 items-start gap-4 ${DENGAN_HASIL.includes(papan.jenis) || papan.jenis === 'HD' ? 'xl:grid-cols-[minmax(0,1fr)_360px]' : ''}`}>
            <div className="flex min-w-0 flex-col gap-4">
              {papan.jenis === 'HD' && shiftAda.length > 0 && (
                <div className="flex flex-wrap gap-2" role="group" aria-label="Pilih shift">
                  <button type="button" className={`chip ${!shift ? 'chip-pilih' : ''}`} onClick={() => setShift(null)}>
                    Semua shift
                  </button>
                  {shiftAda.map((s) => (
                    <button key={s} type="button" className={`chip ${shift === s ? 'chip-pilih' : ''}`} onClick={() => setShift(s)}>
                      {SHIFT[s] ?? jam(s)}
                    </button>
                  ))}
                </div>
              )}
              {papan.jenis === 'RADIOLOGI' ? (
                <GridAlat papan={papan} kini={kini} awal={awalJam} setAwal={setAwalJam} terbuka={terbuka} setTerbuka={setTerbuka} stub={stub} />
              ) : (
                <div className="grid grid-cols-2 gap-4 2xl:grid-cols-4">
                  {LAJUR.map((judul, i) => {
                    const isi = tampil.filter((b) => lajurDari(b.status) === i);
                    return (
                      <section key={judul} className="min-w-0" aria-label={judul}>
                        <h2 className="mx-1 mb-[10px] mt-0 flex justify-between text-[14px] font-extrabold text-tinta-2">
                          {judul} <b className="num text-navy-900">{isi.length}</b>
                        </h2>
                        <ul className="m-0 flex list-none flex-col gap-[10px] p-0">{isi.slice(0, i === 3 ? 8 : 30).map(stub)}</ul>
                        {i === 3 && isi.length > 8 && <p className="mx-1 mt-2 text-[13px] font-bold text-tinta-3">+{isi.length - 8} karcis lainnya</p>}
                        {!isi.length && <p className="mx-1 mt-1 text-[14px] text-tinta-3">Kosong</p>}
                      </section>
                    );
                  })}
                </div>
              )}
            </div>

            {DENGAN_HASIL.includes(papan.jenis) && (
              <aside className="flex flex-col gap-4">
                {unggahKode ? (
                  <FormUnggah
                    key={unggahKode}
                    jenis={papan.jenis}
                    kode={unggahKode}
                    info={papan.menungguUnggah.find((m) => m.kodeBooking === unggahKode) ?? null}
                    batal={() => setUnggahKode(null)}
                    selesai={() => {
                      setUnggahKode(null);
                      muat();
                    }}
                  />
                ) : (
                  <section className="panel px-4 py-4">
                    <h2 className="judul-panel">
                      Menunggu unggah hasil <span className="num">{papan.menungguUnggah.length} karcis</span>
                    </h2>
                    <ul className="m-0 flex list-none flex-col gap-[10px] p-0">
                      {papan.menungguUnggah.map((m) => (
                        <li key={m.kodeBooking}>
                          <button type="button" className="stub" disabled={!bisaUbah} onClick={() => setUnggahKode(m.kodeBooking)}>
                            <div className="r1">
                              <span className="no !text-[16px]">{m.nomorAntrean}</span>
                              <i aria-hidden="true" />
                              <span className="w">{m.selesaiPada ? `selesai ${jamWib(m.selesaiPada)}` : ''}</span>
                            </div>
                            <div className="nm">{m.nama}</div>
                            <div className="mt">
                              <span>{m.layanan}</span>
                              {m.dikembalikan ? <span className="st st-merah">dikembalikan</span> : <span>unggah PDF</span>}
                            </div>
                          </button>
                        </li>
                      ))}
                    </ul>
                    {!papan.menungguUnggah.length && <p className="m-0 text-[14px] text-tinta-3">Semua hasil sudah diunggah.</p>}
                  </section>
                )}
              </aside>
            )}

            {papan.jenis === 'HD' && (
              <aside className="panel px-4 py-4">
                <h2 className="judul-panel">
                  Permintaan tukar jadwal <span className="num">{papan.permintaanTukar.length}</span>
                </h2>
                {papan.permintaanTukar.map((t) => (
                  <div key={t.id} className="border-b border-[#F0F2F5] py-3 last:border-b-0">
                    <b className="block text-[15px]">{t.nama}</b>
                    <p className="m-0 text-[14px] text-tinta-2">
                      <span className="num">
                        {t.dari.tanggal.slice(8)}/{t.dari.tanggal.slice(5, 7)} {jam(t.dari.jam)} → {t.ke.tanggal.slice(8)}/{t.ke.tanggal.slice(5, 7)} {jam(t.ke.jam)}
                      </span>{' '}
                      · sisa {t.ke.sisa} mesin
                    </p>
                    {t.alasan && <p className="m-0 text-[13px] text-tinta-3">“{t.alasan}”</p>}
                    {bisaUbah && (
                      <div className="mt-2 flex gap-2">
                        <button type="button" className="tombol tombol-isi !min-h-10 !px-4 !text-[14px]" disabled={sibuk !== null} onClick={() => putuskan(t.id, true)}>
                          Setujui tukar
                        </button>
                        <button type="button" className="tombol tombol-tonal !min-h-10 !px-4 !text-[14px]" disabled={sibuk !== null} onClick={() => putuskan(t.id, false)}>
                          Tolak
                        </button>
                      </div>
                    )}
                  </div>
                ))}
                {!papan.permintaanTukar.length && <p className="m-0 text-[14px] text-tinta-3">Tidak ada permintaan.</p>}
              </aside>
            )}
          </div>
        </>
      )}
    </>
  );
}

/** Radiologi: baris per alat × kolom 30 menit; setiap karcis menempati slot jamnya. */
function GridAlat({
  papan,
  kini,
  awal,
  setAwal,
  terbuka,
  setTerbuka,
  stub,
}: {
  papan: PapanUnit;
  kini: Date | null;
  awal: number | null;
  setAwal: (n: number) => void;
  terbuka: string | null;
  setTerbuka: (k: string | null) => void;
  stub: (b: StubUnit & { jam: string; unit: string }) => React.ReactNode;
}) {
  const menit = (j: string) => Number(j.slice(0, 2)) * 60 + Number(j.slice(3, 5));
  const semua = papan.unit.flatMap((u) => u.slot.filter((s) => s.booking.length).map((s) => menit(s.jamMulai)));
  const kiniM = kini ? Number(jamWib(kini).slice(0, 2)) * 60 + Number(jamWib(kini).slice(3, 5)) : 8 * 60;
  const mulai = awal ?? Math.max(8 * 60, Math.min(...(semua.length ? semua : [kiniM]), kiniM - 90) - ((Math.min(...(semua.length ? semua : [kiniM]), kiniM - 90) % 30) || 0));
  const kolom = Array.from({ length: 8 }, (_, i) => mulai + i * 30);
  const fmt = (m: number) => `${String(Math.floor(m / 60)).padStart(2, '0')}.${String(m % 60).padStart(2, '0')}`;
  const dipilih = papan.unit.flatMap((u) => u.slot.flatMap((s) => s.booking.map((b) => ({ ...b, jam: s.jamMulai, unit: u.kode })))).find((b) => b.kodeBooking === terbuka);

  return (
    <section className="panel overflow-hidden px-4 py-3">
      <div className="mb-2 flex items-center justify-between gap-2">
        <h2 className="m-0 text-[16px] font-extrabold text-navy-900">Jadwal per alat</h2>
        <div className="flex gap-1">
          <button type="button" className="tombol tombol-teks !min-h-9" onClick={() => setAwal(Math.max(6 * 60, mulai - 120))}>
            <Ikon nama="kiri" />
            Lebih awal
          </button>
          <button type="button" className="tombol tombol-teks !min-h-9" onClick={() => setAwal(Math.min(16 * 60, mulai + 120))}>
            Lebih siang
            <Ikon nama="kanan" />
          </button>
        </div>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[720px] border-collapse text-[12px]" style={{ tableLayout: 'fixed' }}>
          <thead>
            <tr>
              <th scope="col" className="w-[96px] border-b border-garis px-1 py-[6px] text-left font-extrabold text-tinta-3">
                Alat
              </th>
              {kolom.map((m) => (
                <th key={m} scope="col" className={`num border-b border-garis px-1 py-[6px] text-left font-extrabold ${kiniM >= m && kiniM < m + 30 ? 'text-navy' : 'text-tinta-3'}`}>
                  {fmt(m)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {papan.unit.map((u) => (
              <tr key={u.kode}>
                <th scope="row" className="border-b border-[#F0F2F5] py-2 pr-2 text-left align-top text-[14px] font-extrabold text-navy-900">
                  {u.nama.replace('Radiologi · ', '')}
                  <small className="block text-[12px] font-semibold text-tinta-3">{u.durasiSlotMenit} mnt</small>
                </th>
                {kolom.map((m) => {
                  const isi = u.slot.filter((s) => menit(s.jamMulai) >= m && menit(s.jamMulai) < m + 30).flatMap((s) => s.booking.map((b) => ({ ...b, jam: s.jamMulai })));
                  return (
                    <td key={m} className="border-b border-l border-dashed border-[#E1E5EC] p-[3px] align-top">
                      <div className="flex flex-col gap-[3px]">
                        {isi.map((b) => {
                          const sel = b.status === 'SELESAI' || b.status === 'TIDAK_HADIR';
                          const hadir = ['CHECK_IN', 'DIPANGGIL', 'DILAYANI'].includes(b.status);
                          return (
                            <button
                              key={b.kodeBooking}
                              type="button"
                              onClick={() => setTerbuka(terbuka === b.kodeBooking ? null : b.kodeBooking)}
                              aria-pressed={terbuka === b.kodeBooking}
                              className={`truncate rounded-[6px] px-[6px] py-[5px] text-left font-bold leading-tight ${
                                terbuka === b.kodeBooking ? 'bg-navy text-white' : sel ? 'bg-batal text-tinta-3' : hadir ? 'bg-navy-wadah text-navy-900' : 'bg-navy-tipis text-navy-900'
                              }`}
                            >
                              {b.nomorAntrean}
                              <small className={`block truncate text-[12px] font-semibold ${terbuka === b.kodeBooking ? 'text-white/80' : 'text-tinta-3'}`}>{sel ? 'selesai' : hadir ? 'hadir' : b.nama.split(' ')[0]}</small>
                            </button>
                          );
                        })}
                        {!isi.length && <span className="block h-[38px] rounded-[6px] border-[1.5px] border-dashed border-garis" aria-hidden="true" />}
                      </div>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="legenda mt-3">
        <span>
          <i className="bg-navy-tipis" />
          Terjadwal
        </span>
        <span>
          <i className="bg-navy-wadah" />
          Hadir / diperiksa
        </span>
        <span>
          <i className="bg-batal" />
          Selesai
        </span>
      </div>
      {dipilih && <ul className="m-0 mt-4 max-w-[420px] list-none p-0">{stub(dipilih)}</ul>}
    </section>
  );
}

/** Unggah PDF hasil + nilai (lab/MCU) atau kesan (radiologi), lalu kirim ke dokter validator. */
function FormUnggah({
  jenis,
  kode,
  info,
  batal,
  selesai,
}: {
  jenis: JenisUnit;
  kode: string;
  info: PapanUnit['menungguUnggah'][number] | null;
  batal: () => void;
  selesai: () => void;
}) {
  const snack = useSnackbar();
  const berkasRef = useRef<HTMLInputElement>(null);
  const [berkas, setBerkas] = useState<File | null>(null);
  const [kesan, setKesan] = useState('');
  const [nilai, setNilai] = useState<NilaiHasil[]>(() => (info?.layanan ?? '').split(', ').filter(Boolean).map((n) => ({ nama: n, hasil: '', satuan: '', rujukan: '', tanda: null })));
  const [validator, setValidator] = useState<{ id: string; nama: string }[]>([]);
  const [validatorId, setValidatorId] = useState('');
  const [galat, setGalat] = useState<string | null>(null);
  const [sibuk, setSibuk] = useState(false);

  useEffect(() => {
    api<{ id: string; nama: string }[]>(`/admin/penunjang/validator/${jenis}`)
      .then((v) => {
        setValidator(v);
        setValidatorId(v[0]?.id ?? '');
      })
      .catch(() => {});
  }, [jenis]);

  const ubahNilai = (i: number, k: keyof NilaiHasil, v: string) => setNilai((n) => n.map((x, j) => (j === i ? { ...x, [k]: k === 'tanda' ? (v || null) : v } : x)));

  async function kirim() {
    setGalat(null);
    if (!berkas) return setGalat('Lampirkan PDF hasil.');
    const terisi = nilai.filter((n) => n.nama.trim() && n.hasil.trim());
    setSibuk(true);
    try {
      const form = new FormData();
      form.append('berkas', berkas);
      form.append('validatorId', validatorId);
      if (kesan.trim()) form.append('kesan', kesan.trim());
      if (jenis !== 'RADIOLOGI' && terisi.length) form.append('nilai', JSON.stringify(terisi.map((n) => ({ ...n, satuan: n.satuan || undefined, rujukan: n.rujukan || undefined }))));
      const r = await unggah<{ nomor: string }>(`/admin/penunjang/booking/${kode}/hasil`, form);
      snack({ pesan: `${r.nomor} dikirim ke dokter. Cap "Hasil diunggah" tampil di HP pasien.` });
      selesai();
    } catch (e) {
      setGalat(pesanGalat(e));
      setSibuk(false);
    }
  }

  return (
    <section className="panel flex flex-col gap-4 px-5 py-[18px]" aria-label="Unggah hasil">
      <div>
        <h2 className="m-0 text-[18px] font-extrabold text-navy-900">Unggah hasil · {info?.nomorAntrean ?? kode}</h2>
        <p className="m-0 text-[14px] text-tinta-2">
          {info?.nama} · {info?.layanan}
          {info?.selesaiPada ? ` · selesai ${jamWib(info.selesaiPada)}` : ''}
        </p>
        {info?.dikembalikan && <p className="m-0 mt-1 text-[14px] font-bold text-merah">Dikembalikan dokter: {info.dikembalikan}</p>}
      </div>
      <button type="button" onClick={() => berkasRef.current?.click()} className="grid grid-cols-[32px_1fr] items-center gap-3 rounded-[12px] border-2 border-dashed border-outline-chip bg-layar p-4 text-left text-[14px] text-tinta-2 hover:bg-navy-tipis">
        <Ikon nama="dok" className="h-7 w-7 text-navy" />
        <span>
          <b className="block text-tinta">{berkas ? berkas.name : 'Pilih PDF hasil'}</b>
          {berkas ? `${Math.max(1, Math.round(berkas.size / 1024))} KB · klik untuk ganti` : jenis === 'RADIOLOGI' ? 'Ekspertise dari PACS' : 'Dari SIMRS lab'}
        </span>
      </button>
      <input ref={berkasRef} type="file" accept="application/pdf" className="hidden" onChange={(e) => setBerkas(e.target.files?.[0] ?? null)} />
      {jenis !== 'RADIOLOGI' && (
        <div className="flex flex-col gap-2">
          <div className="label">Nilai yang tampil di HP pasien</div>
          {nilai.map((n, i) => (
            <div key={i} className="grid grid-cols-[1fr_70px] gap-2 rounded-[10px] bg-layar p-2">
              <input className="h-9 rounded-[6px] bg-white px-2 text-[13px] font-bold shadow-[inset_0_0_0_1px_#A9B2C1]" value={n.nama} onChange={(e) => ubahNilai(i, 'nama', e.target.value)} aria-label="Nama pemeriksaan" />
              <select className="h-9 rounded-[6px] bg-white px-1 text-[13px] shadow-[inset_0_0_0_1px_#A9B2C1]" value={n.tanda ?? ''} onChange={(e) => ubahNilai(i, 'tanda', e.target.value)} aria-label="Tanda">
                <option value="">normal</option>
                <option value="TINGGI">tinggi</option>
                <option value="RENDAH">rendah</option>
              </select>
              <div className="col-span-2 grid grid-cols-3 gap-2">
                <input className="num h-9 rounded-[6px] bg-white px-2 text-[13px] shadow-[inset_0_0_0_1px_#A9B2C1]" placeholder="Hasil" value={n.hasil} onChange={(e) => ubahNilai(i, 'hasil', e.target.value)} aria-label="Hasil" />
                <input className="h-9 rounded-[6px] bg-white px-2 text-[13px] shadow-[inset_0_0_0_1px_#A9B2C1]" placeholder="Satuan" value={n.satuan} onChange={(e) => ubahNilai(i, 'satuan', e.target.value)} aria-label="Satuan" />
                <input className="num h-9 rounded-[6px] bg-white px-2 text-[13px] shadow-[inset_0_0_0_1px_#A9B2C1]" placeholder="Rujukan" value={n.rujukan} onChange={(e) => ubahNilai(i, 'rujukan', e.target.value)} aria-label="Nilai rujukan" />
              </div>
            </div>
          ))}
          <button type="button" className="tombol tombol-teks !min-h-9 self-start" onClick={() => setNilai((n) => [...n, { nama: '', hasil: '', satuan: '', rujukan: '', tanda: null }])}>
            <Ikon nama="tambah" />
            Tambah baris
          </button>
        </div>
      )}
      <label className="field">
        <textarea className="kotak !min-h-[84px]" value={kesan} onChange={(e) => setKesan(e.target.value)} maxLength={1000} />
        <span className="label-field">{jenis === 'RADIOLOGI' ? 'Kesan (tampil di HP pasien)' : 'Kesan / kesimpulan (opsional)'}</span>
      </label>
      <label className="field">
        <select className="kotak" value={validatorId} onChange={(e) => setValidatorId(e.target.value)}>
          {validator.map((v) => (
            <option key={v.id} value={v.id}>
              {v.nama}
            </option>
          ))}
        </select>
        <span className="label-field">Dokter yang memvalidasi</span>
      </label>
      {galat && <Pesan>{galat}</Pesan>}
      <div className="flex flex-wrap gap-2">
        <button type="button" className="tombol tombol-isi" disabled={sibuk || !validatorId} onClick={kirim}>
          {sibuk ? 'Mengunggah…' : 'Kirim ke validasi dokter'}
        </button>
        <button type="button" className="tombol tombol-teks" onClick={batal} disabled={sibuk}>
          Batal
        </button>
      </div>
      <p className="m-0 text-[13px] text-tinta-3">Cap ke-3 &quot;Hasil diunggah&quot; langsung tampil di HP pasien.</p>
    </section>
  );
}

