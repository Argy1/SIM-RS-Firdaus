'use client';

import { useCallback, useEffect, useState } from 'react';
import { Field, Ikon, Memuat, Pesan } from '@firdaus/ui';
import { BilahAtas, bolehBuka } from '@/components/kerangka';
import { PilihPoli } from '@/components/pilih-poli';
import { useSesi, useSnackbar } from '@/components/penyedia';
import { api, pesanGalat } from '@/lib/api';
import { jam, tanggalPendek } from '@/lib/format';
import type { JadwalMingguan, SlotJadwal, Terdampak } from '@/lib/tipe';
import { muatSelisih, sekarangServer } from '@/lib/waktu';

const geserMinggu = (iso: string, minggu: number) => {
  const d = new Date(iso + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() + minggu * 7);
  return d.toISOString().slice(0, 10);
};
const hariIni = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta' }).format(sekarangServer());

export default function HalamanJadwal() {
  const { sesi } = useSesi();
  const snack = useSnackbar();
  const bolehCuti = bolehBuka(sesi?.petugas.peran, { peran: ['ADMISI', 'MANAJEMEN'] });
  const [poli, setPoli] = useState('PD');
  const [mulaiMinggu, setMulaiMinggu] = useState<string | null>(null);
  const [data, setData] = useState<JadwalMingguan | null>(null);
  const [galat, setGalat] = useState<string | null>(null);

  const [dokterId, setDokterId] = useState('');
  const [mulai, setMulai] = useState('');
  const [selesai, setSelesai] = useState('');
  const [alasan, setAlasan] = useState('');
  const [terdampak, setTerdampak] = useState<Terdampak | null>(null);
  const [galatForm, setGalatForm] = useState<string | null>(null);
  const [menyimpan, setMenyimpan] = useState(false);

  useEffect(() => {
    muatSelisih().then(() => {
      const h = hariIni();
      setMulai((m) => m || h);
      setSelesai((s) => s || h);
    });
  }, []);

  const muat = useCallback(async () => {
    try {
      setData(await api<JadwalMingguan>(`/admin/jadwal/${poli}${mulaiMinggu ? `?mulai=${mulaiMinggu}` : ''}`));
      setGalat(null);
    } catch (e) {
      setGalat(pesanGalat(e));
    }
  }, [poli, mulaiMinggu]);

  useEffect(() => {
    muat();
  }, [muat]);

  useEffect(() => {
    if (data && !data.dokter.some((d) => d.dokter.id === dokterId)) setDokterId(data.dokter[0]?.dokter.id ?? '');
  }, [data, dokterId]);

  // Pratinjau pasien terdampak setiap kali dokter atau tanggal berubah.
  useEffect(() => {
    setTerdampak(null);
    setGalatForm(null);
    if (!bolehCuti || !dokterId || !mulai || !selesai) return;
    if (selesai < mulai) {
      setGalatForm('Tanggal selesai tidak boleh sebelum tanggal mulai.');
      return;
    }
    let aktif = true;
    api<Terdampak>('/admin/cuti/pratinjau', { body: { dokterId, mulai, selesai } })
      .then((t) => aktif && setTerdampak(t))
      .catch((e) => aktif && setGalatForm(pesanGalat(e)));
    return () => {
      aktif = false;
    };
  }, [bolehCuti, dokterId, mulai, selesai]);

  async function simpan(e: React.FormEvent) {
    e.preventDefault();
    if (!alasan.trim()) {
      setGalatForm('Tulis alasan cuti. Alasan ikut dikirim ke pasien.');
      return;
    }
    setMenyimpan(true);
    try {
      const r = await api<{ pesan: string }>('/admin/cuti', { body: { dokterId, mulai, selesai, alasan: alasan.trim() } });
      snack({ pesan: r.pesan });
      setAlasan('');
      await muat();
      setTerdampak({ jumlah: 0, pasien: [] });
    } catch (err) {
      setGalatForm(pesanGalat(err));
    } finally {
      setMenyimpan(false);
    }
  }

  const cutiPada = (id: string, tgl: string) => data?.cuti.find((c) => c.dokterId === id && c.mulai <= tgl && tgl <= c.selesai);
  const namaDokter = data?.dokter.find((d) => d.dokter.id === dokterId)?.dokter.nama ?? '';

  function sel(id: string, slot: SlotJadwal[] | undefined, tgl: string) {
    if (!slot?.length) return null;
    const cuti = cutiPada(id, tgl);
    return slot.map((s) =>
      cuti || s.status === 'CUTI' ? (
        <span key={s.jadwalId} className="blok cuti" title={`Cuti: ${cuti?.alasan ?? ''}`}>
          Cuti
          <small className="truncate">{cuti?.alasan.toLowerCase() ?? 'berhalangan'}</small>
        </span>
      ) : (
        <span
          key={s.jadwalId}
          className={`blok ${s.jenisKlinik !== 'REGULER' ? 'eks' : ''}`}
          title={`${jam(s.jamMulai)}–${s.selesaiTentatif ? 'selesai' : jam(s.jamSelesai)} · ${s.terisi}/${s.kuota} terisi`}
        >
          {jam(s.jamMulai)}
          <small className="truncate">
            {s.jenisKlinik !== 'REGULER' ? (s.catatan ?? 'Eksekutif') : s.selesaiTentatif ? 's.d. selesai' : `–${jam(s.jamSelesai)}`}
            {s.sesiId && s.kuota ? ` · ${s.terisi}/${s.kuota}` : ''}
          </small>
        </span>
      ),
    );
  }

  return (
    <>
      <BilahAtas judul="Jadwal & cuti">
        <PilihPoli nilai={poli} onPilih={setPoli} />
      </BilahAtas>
      {galat && <Pesan>{galat}</Pesan>}
      {!data && !galat && <Memuat teks="Memuat jadwal…" />}
      {data && (
        <div className={`grid min-h-0 flex-1 items-start gap-[18px] ${bolehCuti ? 'xl:grid-cols-[minmax(0,1fr)_340px]' : ''}`}>
          <section className="panel min-w-0 px-[14px] py-3">
            <div className="flex flex-wrap items-center justify-between gap-2 px-1 pb-1">
              <h2 className="m-0 text-[16px] font-extrabold text-navy-900">
                Minggu {tanggalPendek(data.hari[0].tanggal)} – {tanggalPendek(data.hari[6].tanggal)}
              </h2>
              <div className="flex gap-1">
                <button type="button" className="tombol tombol-teks !min-h-10" onClick={() => setMulaiMinggu(geserMinggu(data.senin, -1))}>
                  <Ikon nama="kiri" />
                  Sebelumnya
                </button>
                <button type="button" className="tombol tombol-teks !min-h-10" onClick={() => setMulaiMinggu(null)}>
                  Minggu ini
                </button>
                <button type="button" className="tombol tombol-teks !min-h-10" onClick={() => setMulaiMinggu(geserMinggu(data.senin, 1))}>
                  Berikutnya
                  <Ikon nama="kanan" />
                </button>
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="minggu min-w-[760px]">
                <thead>
                  <tr>
                    <th scope="col">Dokter</th>
                    {data.hari.map((h) => (
                      <th key={h.hari} scope="col" className={h.tanggal === hariIni() ? '!text-navy' : ''}>
                        {h.nama.slice(0, 3)} <span className="num font-semibold">{Number(h.tanggal.slice(8))}</span>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {data.dokter.map((d) => (
                    <tr key={d.dokter.id}>
                      <th scope="row" className="!text-left !text-[14px] !font-bold !text-tinta">
                        {d.dokter.nama.replace(/,.*$/, '')}
                      </th>
                      {data.hari.map((h) => (
                        <td key={h.hari}>{sel(d.dokter.id, d.slot[String(h.hari)], h.tanggal)}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="legenda px-[6px] pt-[6px]">
              <span>
                <i className="bg-navy-tipis" />
                Reguler
              </span>
              <span>
                <i className="bg-white shadow-[inset_0_0_0_1px_#A9B2C1]" />
                Eksekutif / Sunday Clinic
              </span>
              <span>
                <i className="bg-[repeating-linear-gradient(135deg,#ECEEF2_0_3px,#fff_3px_6px)] shadow-[inset_0_0_0_1px_#C9CFDA]" />
                Cuti
              </span>
              <span className="ml-auto text-tinta-3">Angka = pasien terdaftar / kuota</span>
            </div>
          </section>

          {bolehCuti && (
            <form className="panel flex flex-col gap-4 px-5 py-[18px]" onSubmit={simpan} aria-label="Input cuti dokter">
              <h2 className="m-0 text-[18px] font-extrabold text-navy-900">Input cuti dokter</h2>
              <Field label="Dokter">
                <select className="kotak" value={dokterId} onChange={(e) => setDokterId(e.target.value)}>
                  {data.dokter.map((d) => (
                    <option key={d.dokter.id} value={d.dokter.id}>
                      {d.dokter.nama}
                    </option>
                  ))}
                </select>
              </Field>
              <div className="grid grid-cols-2 gap-[10px]">
                <Field label="Mulai">
                  <input className="kotak num" type="date" value={mulai} min={hariIni()} onChange={(e) => setMulai(e.target.value)} required />
                </Field>
                <Field label="Sampai">
                  <input className="kotak num" type="date" value={selesai} min={mulai} onChange={(e) => setSelesai(e.target.value)} required />
                </Field>
              </div>
              <Field label="Alasan" bantu="Ikut dikirim ke pasien lewat WhatsApp">
                <input className="kotak" value={alasan} onChange={(e) => setAlasan(e.target.value)} placeholder="Mis. seminar kedokteran" maxLength={120} />
              </Field>

              <div aria-live="polite" className="flex flex-col gap-[10px]">
                {terdampak === null && !galatForm && <p className="m-0 text-[14px] text-tinta-3">Memeriksa pasien terdampak…</p>}
                {terdampak && (
                  <p className="m-0 text-[14px] font-extrabold text-tinta-2">
                    {terdampak.jumlah ? `${terdampak.jumlah} pasien terdampak` : 'Tidak ada pasien terdampak'}
                  </p>
                )}
                {terdampak?.pasien.slice(0, 3).map((p) => (
                  <div key={p.kodeBooking} className="stub">
                    <div className="r1">
                      <span className="no !text-[16px]">{p.nomorAntrean ?? p.kodeBooking}</span>
                      <i aria-hidden="true" />
                      <span className="w">
                        {tanggalPendek(p.tanggal)} {p.jam ? jam(p.jam) : ''}
                      </span>
                    </div>
                    <div className="nm !text-[14px]">
                      {p.nama} · {p.penjamin}
                    </div>
                  </div>
                ))}
                {terdampak && terdampak.jumlah > 3 && (
                  <p className="m-0 text-[13px] text-tinta-3">+{terdampak.jumlah - 3} pasien lain · semua dikabari lewat WhatsApp & aplikasi</p>
                )}
                {galatForm && <Pesan>{galatForm}</Pesan>}
              </div>

              <button className="tombol tombol-isi mt-auto" disabled={menyimpan || !dokterId || Boolean(galatForm && !alasan)}>
                {menyimpan ? 'Menyimpan…' : terdampak?.jumlah ? `Simpan cuti & kabari ${terdampak.jumlah} pasien` : 'Simpan cuti'}
              </button>
              {namaDokter && <p className="-mt-2 m-0 text-[13px] text-tinta-3">Sesi {namaDokter.replace(/,.*$/, '')} pada rentang ini ditutup untuk pendaftaran.</p>}
            </form>
          )}
        </div>
      )}
    </>
  );
}
