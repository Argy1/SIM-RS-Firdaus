'use client';

import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Ikon, Memuat, Pesan } from '@firdaus/ui';
import { BilahAtas } from '@/components/kerangka';
import { useSesi } from '@/components/penyedia';
import { api, pesanGalat, unduhBerkas } from '@/lib/api';
import { jamWib, tanggalPendek } from '@/lib/format';

type Periode = 'hari' | 'besok' | '7' | 'tanggal';
type Kelompok = 'TERJADWAL' | 'CHECK_IN' | 'DIPANGGIL' | 'SELESAI' | 'MENUNGGU_BAYAR' | 'BATAL' | 'TIDAK_HADIR';
type Baris = {
  kodeBooking: string;
  jenis: string;
  tanggal: string;
  jam: string | null;
  nomorAntrean: string | null;
  pasien: { nama: string; noRm: string | null };
  layanan: string;
  layananSub: string;
  penjamin: { jenis: string; nama: string };
  sumber: string;
  status: string;
  labelStatus: string;
  alasanBatal: string | null;
};
type Daftar = { rentang: { dari: string; sampai: string }; jumlah: Record<string, number>; total: number; halaman: number; totalHalaman: number; item: Baris[] };
type Kiriman = { label: string; status: 'TERKIRIM' | 'TERKIRIM_ULANG' | 'ANTRE' | 'PERLU_TINDAKAN' | 'TIDAK_ADA'; waktu: string | null; gagalDulu: boolean } | null;
type Detail = Baris & {
  pasien: { nama: string; noRm: string | null; nikSamaran: string | null; noHpSamaran: string | null };
  poliKode: string | null;
  unitJenis: string | null;
  lokasi: string | null;
  noSep: string | null;
  noRujukan: string | null;
  keluhan: string | null;
  didaftarkan: { sumber: string; akun: string | null; waktu: string };
  pembayaran: { jumlah: number; metode: string | null; status: string; kedaluwarsaPada: string; dibayarPada: string | null } | null;
  checkInDibuka: string | null;
  dipindahDari: string | null;
  dipindahKe: string | null;
  jejak: { waktu: string; status: string; label: string; oleh: string; catatan: string | null; task: Kiriman }[];
  nanti: { status: string; label: string; task: number | null }[];
  pesan: { waktu: string; kode: string; label: string; kanal: string[]; gagal: boolean }[];
  tindakan: ('CHECK_IN' | 'PAPAN' | 'CETAK' | 'TAGIHAN' | 'PINDAH' | 'BATAL')[];
};
type Sesi = { sesiId: string; tanggal: string; hari: string; jamMulai: string; jamSelesai: string; bisaDipesan: boolean; dokter: { nama: string }; sisaKuota?: number; sisa?: number };

const PERIODE: [Periode, string][] = [
  ['hari', 'Hari ini'],
  ['besok', 'Besok'],
  ['7', '7 hari'],
  ['tanggal', 'Pilih tanggal'],
];
const JENIS: [string, string][] = [
  ['', 'Semua layanan'],
  ['POLI', 'Poli'],
  ['LAB', 'Lab'],
  ['RADIOLOGI', 'Radiologi'],
  ['MCU', 'MCU'],
  ['HD', 'HD'],
  ['REHAB', 'Rehab'],
];
const KELOMPOK: [Kelompok | '', string][] = [
  ['', 'Semua status'],
  ['TERJADWAL', 'Terjadwal'],
  ['CHECK_IN', 'Sudah check-in'],
  ['DIPANGGIL', 'Dipanggil'],
  ['SELESAI', 'Selesai'],
  ['MENUNGGU_BAYAR', 'Menunggu bayar'],
  ['BATAL', 'Batal'],
  ['TIDAK_HADIR', 'Tidak hadir'],
];
const SUMBER: [string, string][] = [
  ['', 'Sumber: semua'],
  ['APP', 'Aplikasi'],
  ['WEB', 'Web'],
  ['LOKET', 'Loket'],
  ['MOBILE_JKN', 'Mobile JKN'],
];
const LABEL_PENJAMIN: Record<string, string> = { BPJS: 'BPJS', UMUM: 'Umum', ASURANSI: 'Asuransi', PERUSAHAAN: 'Perusahaan' };

function ChipStatus({ status, label, alasan }: { status: string; label: string; alasan?: string | null }) {
  const kelas =
    status === 'DIPANGGIL' || status === 'DILAYANI'
      ? 'st-koral'
      : status === 'SELESAI'
        ? 'st-hijau'
        : status === 'MENUNGGU_BAYAR'
          ? 'st-amber'
          : ['DIBATALKAN', 'KEDALUWARSA', 'TIDAK_HADIR'].includes(status)
            ? 'st-abu'
            : 'st-navy';
  return (
    <span className={`st ${kelas}`}>
      {status === 'SELESAI' && <Ikon nama="centang" />}
      {label}
      {status === 'DIBATALKAN' && alasan && /cuti/i.test(alasan) ? ' · dokter cuti' : ''}
    </span>
  );
}

function ChipKiriman({ k }: { k: Kiriman }) {
  if (!k || k.status === 'TIDAK_ADA') return k ? <span className="st st-abu">{k.label} · belum tercatat</span> : null;
  if (k.status === 'TERKIRIM' || k.status === 'TERKIRIM_ULANG')
    return (
      <>
        {k.gagalDulu && (
          <span className="st st-merah">
            <Ikon nama="peringatan" />
            {k.label} gagal
          </span>
        )}
        <span className="st st-hijau">
          <Ikon nama={k.status === 'TERKIRIM_ULANG' ? 'ulang' : 'centang'} />
          {k.status === 'TERKIRIM_ULANG' ? `Terkirim ulang ${k.waktu ? jamWib(k.waktu) : ''}` : `${k.label} · terkirim`}
        </span>
      </>
    );
  return (
    <span className="st st-merah">
      <Ikon nama="peringatan" />
      {k.label} · {k.status === 'PERLU_TINDAKAN' ? 'perlu tindakan IT' : 'menunggu kirim ulang'}
    </span>
  );
}

/** Cetak karcis 58 mm di jendela terpisah (printer termal loket). */
function cetakKarcis(d: Detail) {
  const w = window.open('', '_blank', 'width=320,height=600');
  if (!w) return;
  // Semua nilai di-escape: nama pasien & catatan berasal dari input pengguna.
  const esc = (v: string) => v.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
  const baris = (a: string, b: string) => `<div class="b"><span>${esc(a)}</span><i></i><b>${esc(b)}</b></div>`;
  w.document.write(`<!doctype html><html lang="id"><head><meta charset="utf-8"><title>Karcis ${esc(d.kodeBooking)}</title><style>
    @page { size: 58mm auto; margin: 3mm; } body { font-family: Manrope, Arial, sans-serif; width: 52mm; margin: 0; color: #000; font-size: 9pt; }
    .kop { text-align: center; font-weight: 800; letter-spacing: .15em; font-size: 8pt; } .no { text-align: center; font-size: 28pt; font-weight: 800; margin: 4px 0; }
    .b { display: flex; gap: 4px; align-items: baseline; } .b span { white-space: nowrap; } .b i { flex: 1; border-bottom: 1px dotted #000; } .b b { text-align: right; }
    hr { border: 0; border-top: 1px dashed #000; margin: 6px 0; } .kecil { font-size: 7pt; text-align: center; }
  </style></head><body>
    <div class="kop">FIRDAUS HOSPITAL</div><div class="kecil">Karcis antrean · cetak ulang</div><hr>
    ${d.nomorAntrean ? `<div class="no">${esc(d.nomorAntrean)}</div>` : ''}
    ${baris('Kode', d.kodeBooking)}${baris('Pasien', d.pasien.nama)}${baris('Layanan', d.layanan)}${d.layananSub ? baris('', d.layananSub) : ''}
    ${baris('Tanggal', tanggalPendek(d.tanggal))}${d.jam ? baris('Perkiraan', d.jam) : ''}${d.lokasi ? baris('Lokasi', d.lokasi) : ''}${baris('Penjamin', LABEL_PENJAMIN[d.penjamin.jenis] ?? d.penjamin.nama)}
    <hr><div class="kecil">Dicetak ${jamWib(new Date())} · tunjukkan karcis ini atau QR di aplikasi saat check-in</div>
    <script>window.onload = () => { window.print(); setTimeout(() => window.close(), 300); };</script>
  </body></html>`);
  w.document.close();
}

/** Booking petugas (A3 daftar + A4 detail). */
export default function HalamanBooking() {
  const { sesi } = useSesi();
  const [periode, setPeriode] = useState<Periode>('hari');
  const [tanggal, setTanggal] = useState('');
  const [jenis, setJenis] = useState('');
  const [status, setStatus] = useState<Kelompok | ''>('');
  const [sumber, setSumber] = useState('');
  const [q, setQ] = useState('');
  const [qTunda, setQTunda] = useState('');
  const [halaman, setHalaman] = useState(1);
  const [data, setData] = useState<Daftar | null>(null);
  const [galat, setGalat] = useState<string | null>(null);
  const [pilih, setPilih] = useState<string | null>(null);
  const [detail, setDetail] = useState<Detail | null>(null);
  const [galatDetail, setGalatDetail] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [mode, setMode] = useState<'lihat' | 'batal' | 'pindah'>('lihat');
  const [alasan, setAlasan] = useState('');
  const [sesiPengganti, setSesiPengganti] = useState<Sesi[] | null>(null);
  const [sibuk, setSibuk] = useState(false);
  const jeda = useRef<ReturnType<typeof setTimeout>>(undefined);

  const kueri = useCallback(() => {
    const u = new URLSearchParams({ periode, halaman: String(halaman) });
    if (periode === 'tanggal' && tanggal) u.set('tanggal', tanggal);
    if (jenis) u.set('jenis', jenis);
    if (status) u.set('status', status);
    if (sumber) u.set('sumber', sumber);
    if (q) u.set('q', q);
    return u.toString();
  }, [periode, tanggal, jenis, status, sumber, q, halaman]);

  // Hanya respons permintaan terakhir yang dipakai (filter bisa berubah sebelum respons lama tiba).
  const nomorMinta = useRef(0);
  const muat = useCallback(async () => {
    if (periode === 'tanggal' && !tanggal) return;
    const ke = ++nomorMinta.current;
    try {
      const hasil = await api<Daftar>(`/admin/booking?${kueri()}`);
      if (ke !== nomorMinta.current) return;
      setData(hasil);
      setGalat(null);
    } catch (e) {
      if (ke === nomorMinta.current) setGalat(pesanGalat(e));
    }
  }, [kueri, periode, tanggal]);

  const muatDetail = useCallback(async (kode: string) => {
    try {
      setDetail(await api<Detail>(`/admin/booking/${kode}`));
      setGalatDetail(null);
    } catch (e) {
      setDetail(null);
      setGalatDetail(pesanGalat(e));
    }
  }, []);

  useEffect(() => {
    muat();
    const t = setInterval(muat, 20_000);
    return () => clearInterval(t);
  }, [muat]);

  // Tautan langsung: /booking?kode=FC-XXXXXX
  useEffect(() => {
    const kode = new URLSearchParams(window.location.search).get('kode');
    if (kode) {
      setPilih(kode.toUpperCase());
      setQ(kode.toUpperCase());
      setQTunda(kode.toUpperCase());
      setPeriode('7');
    }
  }, []);

  useEffect(() => {
    setMode('lihat');
    setAlasan('');
    setSesiPengganti(null);
    setInfo(null);
    if (!pilih) {
      setDetail(null);
      return;
    }
    const u = new URL(window.location.href);
    u.searchParams.set('kode', pilih);
    window.history.replaceState(null, '', u);
    muatDetail(pilih);
  }, [pilih, muatDetail]);

  const ubahCari = (v: string) => {
    setQTunda(v);
    clearTimeout(jeda.current);
    jeda.current = setTimeout(() => {
      setQ(v.trim());
      setHalaman(1);
    }, 350);
  };
  const ubah = <T,>(set: (v: T) => void) => (v: T) => {
    set(v);
    setHalaman(1);
  };

  const jalankan = async (kerja: () => Promise<unknown>, pesanBerhasil: string) => {
    setSibuk(true);
    try {
      await kerja();
      setInfo(pesanBerhasil);
      setMode('lihat');
      await Promise.all([muat(), pilih ? muatDetail(pilih) : null]);
    } catch (e) {
      setInfo(null);
      setGalatDetail(pesanGalat(e));
    } finally {
      setSibuk(false);
    }
  };

  const bukaPindah = async (d: Detail) => {
    setMode('pindah');
    setSesiPengganti(null);
    const besok = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta' }).format(new Date(Date.now() + 86_400_000));
    try {
      const r = await api<{ sesi: Sesi[] }>(`/jadwal/ketersediaan?poli=${d.poliKode}&penjamin=${d.penjamin.jenis === 'BPJS' ? 'BPJS' : 'UMUM'}&dari=${besok}`, { publik: true });
      setSesiPengganti(r.sesi.filter((s) => s.bisaDipesan).slice(0, 8));
    } catch (e) {
      setGalatDetail(pesanGalat(e));
    }
  };

  const judulRentang = data
    ? data.rentang.dari === data.rentang.sampai
      ? new Intl.DateTimeFormat('id-ID', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' }).format(new Date(data.rentang.dari + 'T00:00:00Z'))
      : `${tanggalPendek(data.rentang.dari)} – ${tanggalPendek(data.rentang.sampai)}`
    : '';

  return (
    <>
      <BilahAtas judul="Booking">
        {data && (
          <span className="num text-[15px] text-tinta-2">
            {judulRentang} · {data.jumlah.SEMUA.toLocaleString('id-ID')} booking
          </span>
        )}
        <label className="ml-2 flex h-10 min-w-[280px] items-center gap-2 rounded-full bg-white px-4 text-[14px] text-tinta-3 shadow-[inset_0_0_0_1px_var(--color-garis)]">
          <Ikon nama="cari" className="h-4 w-4" />
          <input
            value={qTunda}
            onChange={(e) => ubahCari(e.target.value)}
            placeholder="Cari kode, nama, No. RM, atau NIK"
            aria-label="Cari booking"
            className="min-w-0 flex-1 bg-transparent text-tinta outline-none placeholder:text-tinta-3"
          />
          {qTunda && (
            <button type="button" aria-label="Kosongkan pencarian" onClick={() => ubahCari('')} className="text-tinta-3 hover:text-tinta">
              <Ikon nama="silang" className="h-4 w-4" />
            </button>
          )}
        </label>
      </BilahAtas>

      <div className="flex flex-wrap items-center gap-2">
        <div className="segmen" role="group" aria-label="Periode">
          {PERIODE.map(([v, l]) => (
            <button key={v} type="button" aria-pressed={periode === v} onClick={() => ubah(setPeriode)(v)}>
              {l}
            </button>
          ))}
        </div>
        {periode === 'tanggal' && (
          <input
            type="date"
            value={tanggal}
            onChange={(e) => ubah(setTanggal)(e.target.value)}
            aria-label="Tanggal"
            className="h-10 rounded-[8px] bg-white px-3 text-[14px] font-bold text-tinta-2 shadow-[inset_0_0_0_1px_var(--color-outline-chip)]"
          />
        )}
        <div className="flex flex-wrap gap-[6px]" role="group" aria-label="Layanan">
          {JENIS.map(([v, l]) => (
            <button key={v} type="button" aria-pressed={jenis === v} className={`chip ${jenis === v ? 'chip-pilih' : ''}`} onClick={() => ubah(setJenis)(v)}>
              {l}
            </button>
          ))}
        </div>
        <div className="ml-auto flex items-center gap-2">
          <select
            value={sumber}
            onChange={(e) => ubah(setSumber)(e.target.value)}
            aria-label="Sumber pendaftaran"
            className="h-9 rounded-[8px] bg-white px-3 text-[14px] font-bold text-tinta-2 shadow-[inset_0_0_0_1px_var(--color-outline-chip)]"
          >
            {SUMBER.map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
          </select>
          <button type="button" className="tombol tombol-teks !min-h-9 !text-[14px]" onClick={() => unduhBerkas(`/admin/booking/csv?${kueri()}`, 'booking.csv').catch((e) => setGalat(pesanGalat(e)))}>
            <Ikon nama="unduh" />
            CSV
          </button>
        </div>
      </div>

      <div className="flex flex-wrap gap-[6px]" role="group" aria-label="Status">
        {KELOMPOK.map(([v, l]) => (
          <button key={v} type="button" aria-pressed={status === v} className={`chip ${status === v ? 'chip-pilih' : ''}`} onClick={() => ubah(setStatus)(v)}>
            {l}
            <span className="num text-[12px] font-extrabold">{data ? (data.jumlah[v || 'SEMUA'] ?? 0).toLocaleString('id-ID') : '·'}</span>
          </button>
        ))}
      </div>

      {galat && <Pesan>{galat}</Pesan>}
      {periode === 'tanggal' && !tanggal && <Pesan jenis="info">Pilih tanggal untuk menampilkan booking.</Pesan>}
      {!data && !galat && (periode !== 'tanggal' || tanggal) && <Memuat teks="Memuat booking…" />}

      {data && (
        <div className={`grid items-start gap-[14px] ${pilih ? "xl:grid-cols-[minmax(0,1fr)_420px]" : ""}`}>
          <section className="panel min-w-0 overflow-x-auto" aria-label="Daftar booking">
            <table className="tabel min-w-[820px]">
              <thead>
                <tr>
                  <th scope="col">Jam</th>
                  <th scope="col">Booking</th>
                  <th scope="col">Pasien</th>
                  <th scope="col">Layanan</th>
                  <th scope="col">Penjamin</th>
                  <th scope="col">Status</th>
                </tr>
              </thead>
              <tbody>
                {data.item.map((b) => (
                  <tr
                    key={b.kodeBooking}
                    onClick={() => setPilih(b.kodeBooking)}
                    className={`cursor-pointer transition-colors ${pilih === b.kodeBooking ? 'bg-navy-wadah' : 'hover:bg-navy-tipis'} ${['DIBATALKAN', 'KEDALUWARSA'].includes(b.status) ? 'text-tinta-3' : ''}`}
                  >
                    <td className="whitespace-nowrap">
                      <b className="text-[15px] font-extrabold text-navy-900">{b.jam ?? '–'}</b>
                      {data.rentang.dari !== data.rentang.sampai && <small className="block text-[12px] font-semibold text-tinta-3">{tanggalPendek(b.tanggal)}</small>}
                    </td>
                    <td>
                      <button type="button" className="text-left font-bold text-tinta hover:underline" onClick={() => setPilih(b.kodeBooking)} aria-pressed={pilih === b.kodeBooking}>
                        {b.kodeBooking}
                      </button>
                      <small className="block text-[12px] font-semibold text-tinta-3">
                        {b.nomorAntrean ? `${b.nomorAntrean} · ` : ''}
                        {b.sumber}
                      </small>
                    </td>
                    <td>
                      <b className="block font-bold text-tinta">{b.pasien.nama}</b>
                      <small className="text-[12px] font-semibold text-tinta-3">{b.pasien.noRm ? `RM ${b.pasien.noRm}` : 'belum ada No. RM'}</small>
                    </td>
                    <td className="max-w-[260px]">
                      <b className="block truncate font-bold text-tinta">{b.layanan}</b>
                      <small className="block truncate text-[12px] font-semibold text-tinta-3">{b.layananSub}</small>
                    </td>
                    <td>
                      <span className={`st ${b.penjamin.jenis === 'BPJS' ? 'st-navy' : 'st-abu'}`}>{LABEL_PENJAMIN[b.penjamin.jenis] ?? b.penjamin.nama}</span>
                    </td>
                    <td>
                      <ChipStatus status={b.status} label={b.labelStatus} alasan={b.alasanBatal} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!data.item.length && <p className="m-0 px-5 py-8 text-center text-[15px] text-tinta-2">Tidak ada booking yang cocok dengan filter ini.</p>}
            <div className="flex items-center justify-between gap-3 px-4 py-3 text-[13px] font-semibold text-tinta-3">
              <span className="num">
                {data.total ? `${(data.halaman - 1) * 50 + 1}–${Math.min(data.halaman * 50, data.total)} dari ${data.total.toLocaleString('id-ID')}` : '0 booking'} · urut tanggal & jam
              </span>
              <span className="flex gap-2">
                <button type="button" className="tombol tombol-teks !min-h-8 !text-[13px]" disabled={data.halaman <= 1} onClick={() => setHalaman((h) => h - 1)}>
                  ‹ Sebelumnya
                </button>
                <button type="button" className="tombol tombol-teks !min-h-8 !text-[13px]" disabled={data.halaman >= data.totalHalaman} onClick={() => setHalaman((h) => h + 1)}>
                  Berikutnya ›
                </button>
              </span>
            </div>
          </section>

          {pilih && (
            <aside
              className="fixed inset-y-0 right-0 z-40 w-[min(440px,100vw)] overflow-y-auto bg-meja p-4 shadow-[-8px_0_24px_rgba(15,31,61,.18)] xl:sticky xl:top-4 xl:z-auto xl:max-h-[calc(100dvh-32px)] xl:w-auto xl:bg-transparent xl:p-0 xl:shadow-none"
              aria-label="Detail booking"
            >
              <div className="mb-2 flex justify-end xl:hidden">
                <button type="button" className="tombol tombol-teks !min-h-9" onClick={() => setPilih(null)}>
                  <Ikon nama="silang" />
                  Tutup
                </button>
              </div>
              {galatDetail && <Pesan>{galatDetail}</Pesan>}
              {info && <Pesan jenis="info">{info}</Pesan>}
              {!detail && !galatDetail && <Memuat />}
              {detail && (
                <div className="karcis-bayang">
                  <div className={`karcis !px-[18px] !pb-[22px] !pt-[18px] ${['DIBATALKAN', 'KEDALUWARSA'].includes(detail.status) ? '!bg-[#F4F5F8]' : ''}`}>
                    <div className="flex items-center justify-between gap-2">
                      <span className="kop">Booking {detail.kodeBooking}</span>
                      <ChipStatus status={detail.status} label={detail.labelStatus} />
                    </div>
                    {detail.nomorAntrean && <div className="nomor mt-[10px] text-[40px]">{detail.nomorAntrean}</div>}
                    <div className="mb-1 mt-1 text-[17px] font-extrabold text-tinta">
                      {detail.pasien.nama}
                      {detail.pasien.noRm ? ` · RM ${detail.pasien.noRm}` : ''}
                    </div>
                    <div className="baris !text-[14.5px]">
                      <span>Layanan</span>
                      <i />
                      <b>{detail.layanan}</b>
                    </div>
                    {detail.layananSub && (
                      <div className="baris !text-[14.5px]">
                        <span>{detail.jenis === 'POLI' ? 'Dokter' : 'Rincian'}</span>
                        <i />
                        <b>{detail.layananSub}</b>
                      </div>
                    )}
                    <div className="baris !text-[14.5px]">
                      <span>Jadwal</span>
                      <i />
                      <b className="num">
                        {tanggalPendek(detail.tanggal)}
                        {detail.jam ? ` · perkiraan ${detail.jam}` : ''}
                      </b>
                    </div>
                    {detail.lokasi && (
                      <div className="baris !text-[14.5px]">
                        <span>Lokasi</span>
                        <i />
                        <b>{detail.lokasi}</b>
                      </div>
                    )}
                    <div className="baris !text-[14.5px]">
                      <span>Penjamin</span>
                      <i />
                      <b className="num">
                        {detail.penjamin.nama}
                        {detail.noSep ? ` · SEP ${detail.noSep}` : ''}
                      </b>
                    </div>
                    {detail.pasien.nikSamaran && (
                      <div className="baris !text-[14.5px]">
                        <span>NIK</span>
                        <i />
                        <b className="num">{detail.pasien.nikSamaran}</b>
                      </div>
                    )}
                    <div className="baris !text-[14.5px]">
                      <span>Didaftarkan</span>
                      <i />
                      <b>
                        {detail.didaftarkan.sumber}
                        {detail.didaftarkan.akun ? ` · ${detail.didaftarkan.akun}` : ''}
                      </b>
                    </div>
                    {detail.pembayaran && (
                      <div className="baris !text-[14.5px]">
                        <span>Tagihan</span>
                        <i />
                        <b className="num">
                          Rp{detail.pembayaran.jumlah.toLocaleString('id-ID')} ·{' '}
                          {detail.pembayaran.status === 'MENUNGGU'
                            ? `batas ${jamWib(detail.pembayaran.kedaluwarsaPada)}`
                            : detail.pembayaran.status === 'BERHASIL'
                              ? 'lunas'
                              : detail.pembayaran.status.toLowerCase()}
                        </b>
                      </div>
                    )}
                    {detail.alasanBatal && (
                      <div className="baris !text-[14.5px]">
                        <span>Alasan batal</span>
                        <i />
                        <b>{detail.alasanBatal}</b>
                      </div>
                    )}
                    {(detail.dipindahDari || detail.dipindahKe) && (
                      <p className="m-0 mt-1 text-[13.5px] text-tinta-2">
                        {detail.dipindahDari && (
                          <>
                            Jadwal pengganti dari{' '}
                            <button type="button" className="font-bold text-navy underline underline-offset-4" onClick={() => setPilih(detail.dipindahDari)}>
                              {detail.dipindahDari}
                            </button>
                            .{' '}
                          </>
                        )}
                        {detail.dipindahKe && (
                          <>
                            Sudah dipindah ke{' '}
                            <button type="button" className="font-bold text-navy underline underline-offset-4" onClick={() => setPilih(detail.dipindahKe)}>
                              {detail.dipindahKe}
                            </button>
                            .
                          </>
                        )}
                      </p>
                    )}

                    <hr className="sobek -mx-[18px] my-3" />
                    <div className="mb-2 text-[12px] font-extrabold text-tinta-3">Jejak status{detail.penjamin.jenis === 'BPJS' && detail.jenis === 'POLI' ? ' & task ID BPJS' : ''}</div>
                    <ol className="jejak-bk">
                      {detail.jejak.map((j, i) => (
                        <li key={i} className={j.status === 'DIPANGGIL' ? 'panggil' : ['DIBATALKAN', 'KEDALUWARSA', 'TIDAK_HADIR'].includes(j.status) ? 'abu' : ''}>
                          <span className="w">{tanggalWibSingkat(j.waktu, detail.tanggal)}</span>
                          <b>{j.label}</b> · {j.oleh}
                          {j.catatan && j.catatan !== 'Data demo' ? <span className="block text-[12.5px] text-tinta-3">{j.catatan}</span> : null}
                          {j.task && (
                            <span className="mt-1 flex flex-wrap gap-[6px]">
                              <ChipKiriman k={j.task} />
                            </span>
                          )}
                        </li>
                      ))}
                      {detail.nanti.map((n) => (
                        <li key={n.status} className="nanti">
                          <b>{n.label}</b>
                          {n.task ? ` · task ${n.task} dikirim saat itu` : ''}
                        </li>
                      ))}
                    </ol>

                    {detail.pesan.length > 0 && (
                      <>
                        <hr className="sobek -mx-[18px] my-3" />
                        <div className="mb-1 text-[12px] font-extrabold text-tinta-3">Pesan ke pasien</div>
                        {detail.pesan.map((p, i) => (
                          <div key={i} className="grid grid-cols-[64px_minmax(0,1fr)_auto] items-center gap-2 border-b border-[#EEF0F3] py-[6px] text-[13px] text-tinta-2 last:border-0">
                            <span className="num font-extrabold text-navy-900">{tanggalWibSingkat(p.waktu, detail.tanggal)}</span>
                            <span className="truncate">{p.label}</span>
                            <span className={`st ${p.gagal ? 'st-merah' : 'st-navy'}`}>{p.kanal.map((k) => (k === 'WA' ? 'WA' : 'push')).join(' + ')}</span>
                          </div>
                        ))}
                      </>
                    )}

                    {mode === 'batal' && (
                      <form
                        className="mt-3 flex flex-col gap-2"
                        onSubmit={(e) => {
                          e.preventDefault();
                          jalankan(() => api(`/admin/booking/${detail.kodeBooking}/batal`, { body: { alasan } }), `Booking ${detail.kodeBooking} dibatalkan. Pasien dikabari lewat WA & aplikasi.`);
                        }}
                      >
                        <label className="text-[13px] font-bold text-tinta-2" htmlFor="alasan-batal">
                          Alasan pembatalan (dikirim ke pasien)
                        </label>
                        <textarea
                          id="alasan-batal"
                          value={alasan}
                          onChange={(e) => setAlasan(e.target.value)}
                          rows={2}
                          minLength={5}
                          required
                          className="rounded-[8px] bg-white px-3 py-2 text-[14px] text-tinta shadow-[inset_0_0_0_1px_var(--color-outline-chip)] outline-none focus:shadow-[inset_0_0_0_2px_var(--color-navy)]"
                          placeholder="Mis. pasien meminta batal lewat telepon"
                        />
                        <div className="flex gap-2">
                          <button type="submit" className="tombol tombol-isi !min-h-10 !text-[14px]" disabled={sibuk || alasan.trim().length < 5}>
                            {sibuk ? 'Membatalkan…' : 'Batalkan booking'}
                          </button>
                          <button type="button" className="tombol tombol-teks !min-h-10 !text-[14px]" onClick={() => setMode('lihat')}>
                            Kembali
                          </button>
                        </div>
                      </form>
                    )}

                    {mode === 'pindah' && (
                      <div className="mt-3 flex flex-col gap-2">
                        <div className="text-[13px] font-bold text-tinta-2">Jadwal pengganti di poli yang sama</div>
                        {!sesiPengganti && <Memuat teks="Mencari jadwal…" />}
                        {sesiPengganti?.length === 0 && <p className="m-0 text-[14px] text-tinta-3">Belum ada jadwal kosong dalam waktu dekat.</p>}
                        {sesiPengganti?.map((s) => (
                          <button
                            key={s.sesiId}
                            type="button"
                            disabled={sibuk}
                            onClick={() =>
                              jalankan(async () => {
                                const r = await api<{ kodeBooking: string }>(`/admin/booking/${detail.kodeBooking}/pindah`, { body: { sesiId: s.sesiId } });
                                setTimeout(() => setPilih(r.kodeBooking), 0);
                              }, 'Jadwal pengganti dibuat. Pasien menerima karcis baru lewat WA & aplikasi.')
                            }
                            className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 rounded-[10px] bg-white px-3 py-2 text-left text-[13.5px] shadow-[inset_0_0_0_1px_var(--color-garis)] hover:bg-navy-tipis"
                          >
                            <span>
                              <b className="block text-tinta">
                                {s.hari} {tanggalPendek(s.tanggal)} · {s.jamMulai.replace(':', '.')}–{s.jamSelesai.replace(':', '.')}
                              </b>
                              <span className="text-tinta-3">{s.dokter.nama}</span>
                            </span>
                            <Ikon nama="kanan" className="h-4 w-4 text-navy" />
                          </button>
                        ))}
                        <button type="button" className="tombol tombol-teks self-start !min-h-9 !text-[14px]" onClick={() => setMode('lihat')}>
                          Kembali
                        </button>
                      </div>
                    )}

                    {mode === 'lihat' && detail.tindakan.length > 0 && (
                      <div className="mt-3 flex flex-wrap gap-2">
                        {detail.tindakan.includes('CHECK_IN') && (
                          <button
                            type="button"
                            className="tombol tombol-isi !min-h-10 !px-4 !text-[14px]"
                            disabled={sibuk}
                            onClick={() => jalankan(() => api(`/admin/antrean/booking/${detail.kodeBooking}/check-in`, { body: {} }), 'Check-in berhasil. Pasien masuk antrean poli.')}
                          >
                            <Ikon nama="centang" />
                            Check-in manual
                          </button>
                        )}
                        {detail.tindakan.includes('PINDAH') && (
                          <button type="button" className="tombol tombol-isi !min-h-10 !px-4 !text-[14px]" onClick={() => bukaPindah(detail)}>
                            <Ikon nama="kalender" />
                            Bantu pindah jadwal
                          </button>
                        )}
                        {detail.tindakan.includes('TAGIHAN') && (
                          <button
                            type="button"
                            className="tombol tombol-tonal !min-h-10 !px-4 !text-[14px]"
                            disabled={sibuk}
                            onClick={() => jalankan(() => api(`/admin/booking/${detail.kodeBooking}/kirim-tagihan`, { body: {} }), 'Tagihan dikirim ulang ke WA & aplikasi pasien.')}
                          >
                            <Ikon nama="kirim" />
                            Kirim ulang tagihan
                          </button>
                        )}
                        {detail.tindakan.includes('PAPAN') && (
                          <Link
                            href={detail.jenis === 'POLI' && detail.poliKode ? `/antrean?poli=${detail.poliKode}` : '/penunjang'}
                            className="tombol tombol-tonal !min-h-10 !px-4 !text-[14px]"
                          >
                            <Ikon nama="papan" />
                            Buka di papan antrean
                          </Link>
                        )}
                        {detail.tindakan.includes('CETAK') && (
                          <button type="button" className="tombol tombol-garis !min-h-10 !px-4 !text-[14px]" onClick={() => cetakKarcis(detail)}>
                            <Ikon nama="cetak" />
                            Cetak ulang karcis
                          </button>
                        )}
                        {detail.tindakan.includes('BATAL') && (
                          <button type="button" className="tombol tombol-teks !min-h-10 !px-3 !text-[14px]" onClick={() => setMode('batal')}>
                            <Ikon nama="silang" />
                            Batalkan
                          </button>
                        )}
                      </div>
                    )}
                    {sesi?.petugas.peran === 'MANAJEMEN' || sesi?.petugas.peran === 'IT' ? (
                      <p className="m-0 mt-2 text-[12.5px] text-tinta-3">Peran Anda hanya bisa melihat. Pembukaan detail ini tercatat di audit log.</p>
                    ) : null}
                  </div>
                </div>
              )}
            </aside>
          )}
        </div>
      )}
    </>
  );
}

/** Jam WIB; tambah hari singkat bila kejadian bukan pada tanggal kunjungan. */
function tanggalWibSingkat(iso: string, tanggalKunjungan: string) {
  const tgl = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta' }).format(new Date(iso));
  if (tgl === tanggalKunjungan) return jamWib(iso);
  const hari = new Intl.DateTimeFormat('id-ID', { weekday: 'short', timeZone: 'Asia/Jakarta' }).format(new Date(iso));
  return `${hari} ${jamWib(iso)}`;
}
