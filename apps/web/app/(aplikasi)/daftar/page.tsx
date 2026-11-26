'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import { LABEL_HUBUNGAN } from '@firdaus/shared';
import { api, GalatApi } from '@/lib/api';
import type { Booking, InfoBpjs, Ketersediaan, Pasien, Penjamin, Poli, Rujukan, Sesi } from '@/lib/tipe';
import { hariIniWib, jam, tanggalPanjang } from '@/lib/format';
import { Halaman } from '@/components/kerangka';
import { Ikon } from '@/components/ikon';
import { Baris, Field, Karcis, Memuat, Pesan, Pips, Sobek } from '@/components/ui';

type Langkah = 'pasien' | 'poli' | 'penjamin' | 'jadwal' | 'ringkasan';
const URUTAN: Langkah[] = ['pasien', 'poli', 'penjamin', 'jadwal', 'ringkasan'];
const JUDUL: Record<Langkah, string> = {
  pasien: 'Untuk siapa?',
  poli: 'Pilih poli',
  penjamin: 'Cara bayar',
  jadwal: 'Pilih jadwal dokter',
  ringkasan: 'Periksa pendaftaran',
};

type Draf = {
  pasien?: Pasien;
  poli?: Poli;
  penjamin?: Penjamin;
  rujukan?: Rujukan;
  noPolis?: string;
  sesi?: Sesi;
  keluhan?: string;
};

const KUNCI_DRAF = 'fc.daftar';
const bacaDraf = (): Draf => {
  try {
    return JSON.parse(sessionStorage.getItem(KUNCI_DRAF) ?? '{}');
  } catch {
    return {};
  }
};

function tambahHari(iso: string, n: number) {
  const d = new Date(iso + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/* ───────────── Karcis sementara (terisi sesuai pilihan) ───────────── */

function KarcisSementara({ d }: { d: Draf }) {
  const kosong = <span className="font-semibold text-titik">belum dipilih</span>;
  return (
    <Karcis className="!px-6 !pb-7 !pt-6">
      <div className="kop text-center">Karcis sementara</div>
      <div className="label mt-4 text-center">Nomor antrean</div>
      <div className="nomor mt-1.5 text-center text-[44px] !text-[#8A93A3]">{d.sesi ? `${d.sesi.kodeAntrean}-···` : '···-···'}</div>
      <div className="mt-1 text-center text-[13px] text-tinta-3">Nomor keluar setelah dikonfirmasi</div>
      <Sobek className="-mx-6 mb-3 mt-5" />
      <Baris label="Pasien">{d.pasien?.nama ?? kosong}</Baris>
      <Baris label="Poli">{d.poli?.nama ?? kosong}</Baris>
      <Baris label="Bayar">{d.penjamin ? (d.penjamin.jenis === 'BPJS' ? `BPJS${d.rujukan ? ' · …' + d.rujukan.noRujukan.slice(-4) : ''}` : d.penjamin.nama) : kosong}</Baris>
      <Baris label="Dokter">{d.sesi?.dokter.nama ?? kosong}</Baris>
      <Baris label="Jadwal">{d.sesi ? <span className="num">{`${d.sesi.hari.slice(0, 3)} ${d.sesi.tanggal.slice(8)}/${d.sesi.tanggal.slice(5, 7)} · ${jam(d.sesi.jamMulai)}`}</span> : kosong}</Baris>
    </Karcis>
  );
}

/* ───────────── Langkah 1: pasien ───────────── */

function LangkahPasien({ d, pilih }: { d: Draf; pilih: (p: Pasien) => void }) {
  const [daftar, setDaftar] = useState<Pasien[] | null>(null);
  useEffect(() => {
    api<Pasien[]>('/akun/pasien').then(setDaftar).catch(() => setDaftar([]));
  }, []);
  if (!daftar) return <Memuat />;
  return (
    <div className="flex flex-col gap-4">
      {daftar.length === 0 && <Pesan jenis="info">Belum ada data pasien di akun ini. Tambahkan dulu.</Pesan>}
      <div className="daftar">
        {daftar.map((p) => (
          <button key={p.id} className={`butir ${d.pasien?.id === p.id ? '!bg-navy-wadah' : ''}`} onClick={() => pilih(p)} aria-pressed={d.pasien?.id === p.id}>
            <span className="ik">{p.nama.slice(0, 1)}</span>
            <span>
              <b>{p.nama}</b>
              <small>
                {p.hubungan ? LABEL_HUBUNGAN[p.hubungan] : ''} · {p.umur} tahun{p.noBpjs ? ' · punya BPJS' : ''}
                {p.statusVerifikasi === 'BARU' ? ' · pasien baru' : ''}
              </small>
            </span>
            <Ikon nama="kanan" />
          </button>
        ))}
      </div>
      <Link href="/hubungkan?kembali=/daftar" className="tombol tombol-tonal self-start">
        <Ikon nama="tambah" />
        Tambah anggota keluarga
      </Link>
    </div>
  );
}

/* ───────────── Langkah 2: poli ───────────── */

function LangkahPoli({ d, pilih }: { d: Draf; pilih: (p: Poli) => void }) {
  const [daftar, setDaftar] = useState<Poli[] | null>(null);
  const [cari, setCari] = useState('');
  useEffect(() => {
    api<Poli[]>('/poli', { publik: true }).then(setDaftar).catch(() => setDaftar([]));
  }, []);
  const hasil = useMemo(() => {
    const q = cari.trim().toLowerCase();
    return (daftar ?? []).filter((p) => !q || p.nama.toLowerCase().includes(q) || p.layanan.some((l) => l.toLowerCase().includes(q)));
  }, [daftar, cari]);
  if (!daftar) return <Memuat />;
  return (
    <div className="flex flex-col gap-4">
      <Field label="Cari poli atau keluhan" bantu="Contoh: anak, mata, gigi, diabetes">
        <input className="kotak" value={cari} onChange={(e) => setCari(e.target.value)} autoFocus />
      </Field>
      <div className="daftar">
        {hasil.map((p) => (
          <button key={p.kode} className={`butir ${d.poli?.kode === p.kode ? '!bg-navy-wadah' : ''}`} onClick={() => pilih(p)} aria-pressed={d.poli?.kode === p.kode}>
            <span className="ik">{p.kode}</span>
            <span>
              <b>Poli {p.nama}</b>
              <small>
                {p.jumlahDokter} dokter · {p.layanan.slice(0, 2).join(', ')}
              </small>
            </span>
            <Ikon nama="kanan" />
          </button>
        ))}
        {hasil.length === 0 && <p className="px-4 py-6 text-[15px] text-tinta-2">Tidak ada poli yang cocok dengan “{cari}”.</p>}
      </div>
    </div>
  );
}

/* ───────────── Langkah 3: cara bayar ───────────── */

function StrukBpjs({ info }: { info: InfoBpjs }) {
  const p = info.peserta!;
  return (
    <Karcis>
      <div className="kop">Hasil cek BPJS Kesehatan</div>
      <Sobek className="-mx-5 mb-2 mt-3" />
      <Baris label="Peserta">{p.nama}</Baris>
      <Baris label="No. kartu">
        <span className="num">{p.noKartu.slice(0, 4)} •••• {p.noKartu.slice(-4)}</span>
      </Baris>
      <Baris label="Faskes 1">{p.faskesTk1}</Baris>
      <Baris label="Status">
        <span className={p.status === 'AKTIF' ? '' : 'text-merah'}>{p.status === 'AKTIF' ? `Aktif · kelas ${p.kelas}` : 'TIDAK AKTIF'}</span>
      </Baris>
      {p.keteranganStatus && <Baris label="Keterangan">{p.keteranganStatus}</Baris>}
    </Karcis>
  );
}

function LangkahPenjamin({ d, simpan, lanjut, galatAwal }: { d: Draf; simpan: (x: Partial<Draf>) => void; lanjut: () => void; galatAwal: string | null }) {
  const [penjamin, setPenjamin] = useState<Penjamin[] | null>(null);
  const [bpjs, setBpjs] = useState<InfoBpjs | null>(null);
  const [memuatBpjs, setMemuatBpjs] = useState(false);
  const [galat, setGalat] = useState<string | null>(galatAwal);
  const jenis = d.penjamin?.jenis;

  useEffect(() => {
    api<Penjamin[]>('/penjamin', { publik: true }).then(setPenjamin).catch(() => setPenjamin([]));
  }, []);

  const muatBpjs = useCallback(async () => {
    if (!d.pasien) return;
    setMemuatBpjs(true);
    setGalat(null);
    try {
      setBpjs(await api<InfoBpjs>(`/akun/pasien/${d.pasien.id}/bpjs`));
    } catch (e) {
      setGalat(e instanceof GalatApi ? e.message : 'Gagal mengecek BPJS.');
    } finally {
      setMemuatBpjs(false);
    }
  }, [d.pasien]);

  useEffect(() => {
    if (jenis === 'BPJS' && !bpjs) void muatBpjs();
  }, [jenis, bpjs, muatBpjs]);

  if (!penjamin) return <Memuat />;
  const umum = penjamin.find((p) => p.kode === 'UMUM')!;
  const bpjsP = penjamin.find((p) => p.kode === 'BPJS')!;
  const asuransi = penjamin.filter((p) => p.jenis === 'ASURANSI' || p.jenis === 'PERUSAHAAN');
  const punyaBpjs = Boolean(d.pasien?.noBpjs);

  const pilihan = [
    { p: umum, judul: 'Umum (bayar sendiri)', ket: 'Bayar di kasir setelah diperiksa' },
    { p: bpjsP, judul: 'BPJS Kesehatan', ket: punyaBpjs ? 'Wajib rujukan Faskes 1 atau surat kontrol' : 'Nomor BPJS pasien belum tercatat', mati: !punyaBpjs },
  ];

  const rujukanCocok = (r: Rujukan) => r.poliTujuan === d.poli?.kode || (r.poliTujuan === 'OG' && d.poli?.kode === 'OS');
  const alasanRujukan = (r: Rujukan) => (!rujukanCocok(r) ? `Untuk Poli ${r.namaPoliTujuan}` : !r.masihBerlaku ? `Berakhir ${tanggalPanjang(r.berlakuSampai)}` : null);
  const tidakAktif = bpjs?.peserta && bpjs.peserta.status !== 'AKTIF';

  const bisaLanjut =
    (jenis === 'UMUM') ||
    (jenis === 'ASURANSI' || jenis === 'PERUSAHAAN') ||
    (jenis === 'BPJS' && !tidakAktif && d.rujukan && !alasanRujukan(d.rujukan));

  return (
    <div className="flex flex-col gap-5">
      <div className="daftar">
        {pilihan.map(({ p, judul, ket, mati }) => (
          <button
            key={p.kode}
            disabled={mati}
            className={`butir disabled:opacity-60 ${d.penjamin?.kode === p.kode ? '!bg-navy-wadah' : ''}`}
            onClick={() => simpan({ penjamin: p, rujukan: undefined, sesi: undefined })}
            aria-pressed={d.penjamin?.kode === p.kode}
          >
            <span className="ik">{p.kode === 'BPJS' ? 'JKN' : 'Rp'}</span>
            <span>
              <b>{judul}</b>
              <small>{ket}</small>
            </span>
            {d.penjamin?.kode === p.kode ? <Ikon nama="centang" className="!text-navy" /> : <span />}
          </button>
        ))}
        <div className={`butir !grid-cols-[40px_1fr] ${jenis === 'ASURANSI' || jenis === 'PERUSAHAAN' ? '!bg-navy-wadah' : ''}`}>
          <span className="ik">
            <Ikon nama="perisai" />
          </span>
          <label className="flex min-w-0 flex-col gap-2">
            <b>Asuransi atau perusahaan rekanan</b>
            <select
              className="min-h-12 w-full min-w-0 rounded-[6px] bg-white px-3 text-[16px] shadow-[inset_0_0_0_1.5px_#7D8AA0] focus:shadow-[inset_0_0_0_2.5px_#1C3968] focus:outline-none"
              value={jenis === 'ASURANSI' || jenis === 'PERUSAHAAN' ? d.penjamin!.kode : ''}
              onChange={(e) => {
                const p = asuransi.find((x) => x.kode === e.target.value);
                if (p) simpan({ penjamin: p, rujukan: undefined, sesi: undefined });
              }}
            >
              <option value="" disabled>
                Pilih rekanan ({asuransi.length})
              </option>
              {asuransi.map((a) => (
                <option key={a.kode} value={a.kode}>
                  {a.nama}
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>

      {(jenis === 'ASURANSI' || jenis === 'PERUSAHAAN') && (
        <Field label="Nomor polis / kartu peserta" bantu="Boleh dikosongkan; kartu asli diperiksa di loket">
          <input className="kotak num" value={d.noPolis ?? ''} onChange={(e) => simpan({ noPolis: e.target.value })} />
        </Field>
      )}

      {jenis === 'BPJS' && (memuatBpjs ? <Memuat teks="Mengecek kepesertaan BPJS…" /> : bpjs?.peserta && (
        <div className="flex flex-col gap-4">
          <StrukBpjs info={bpjs} />
          {tidakAktif ? (
            <div className="flex flex-col gap-3">
              <p className="text-[22px] font-extrabold leading-tight tracking-[-.01em] text-navy-900">Anda tetap bisa berobat</p>
              <p className="text-[16px] text-tinta-2">Daftar sebagai pasien umum, atau aktifkan kembali BPJS lewat aplikasi Mobile JKN lalu daftar ulang.</p>
              <button
                className="tombol tombol-isi self-start"
                onClick={() => {
                  simpan({ penjamin: umum, rujukan: undefined, sesi: undefined });
                  lanjut();
                }}
              >
                Daftar sebagai pasien umum
              </button>
            </div>
          ) : (
            <fieldset className="flex flex-col gap-3">
              <legend className="mb-2 text-[16px] font-bold text-navy-900">Pilih rujukan atau surat kontrol</legend>
              {bpjs.rujukan.length === 0 && <Pesan jenis="info">Belum ada rujukan. Minta rujukan ke {bpjs.peserta.faskesTk1}.</Pesan>}
              {bpjs.rujukan.map((r) => {
                const alasan = alasanRujukan(r);
                const dipilih = d.rujukan?.noRujukan === r.noRujukan;
                return (
                  <div key={r.noRujukan} className={alasan ? '' : 'karcis-bayang'}>
                    <button
                      type="button"
                      disabled={Boolean(alasan)}
                      onClick={() => simpan({ rujukan: r, sesi: undefined })}
                      className={`potongan ${dipilih ? 'dipilih' : ''} ${alasan ? 'tutup' : ''}`}
                      aria-pressed={dipilih}
                    >
                      <div className="baris">
                        <b className="dr">{r.jenis === 'SURAT_KONTROL' ? 'Surat kontrol' : 'Rujukan Faskes 1'} · Poli {r.namaPoliTujuan}</b>
                        <i />
                        <b className="num">…{r.noRujukan.slice(-6)}</b>
                      </div>
                      <span className="sisa">
                        {alasan ?? (r.jenis === 'SURAT_KONTROL' ? `Kontrol ${tanggalPanjang(r.tglRencana!)}` : `${r.diagnosa} · berlaku s.d. ${tanggalPanjang(r.berlakuSampai)}`)}
                        {dipilih && (
                          <span className="ml-auto inline-flex items-center gap-1 rounded-[4px] bg-navy px-2 py-0.5 text-[12px] font-extrabold text-white">
                            <Ikon nama="centang" className="h-3.5 w-3.5" strokeWidth={3} />
                            Dipilih
                          </span>
                        )}
                      </span>
                    </button>
                  </div>
                );
              })}
            </fieldset>
          )}
        </div>
      ))}

      {galat && <Pesan>{galat}</Pesan>}
      {!tidakAktif && (
        <button className="tombol tombol-isi w-full md:w-auto md:self-start" disabled={!bisaLanjut} onClick={lanjut}>
          Lanjut pilih jadwal
        </button>
      )}
    </div>
  );
}

/* ───────────── Langkah 4: jadwal ───────────── */

function LangkahJadwal({ d, pilih, galatAwal }: { d: Draf; pilih: (s: Sesi) => void; galatAwal: string | null }) {
  const [data, setData] = useState<Ketersediaan | null>(null);
  const [galat, setGalat] = useState<string | null>(null);
  const [tgl, setTgl] = useState<string | null>(d.sesi?.tanggal ?? null);
  const kontrol = d.rujukan?.jenis === 'SURAT_KONTROL' ? d.rujukan.tglRencana : null;

  useEffect(() => {
    const dari = kontrol ?? hariIniWib();
    const sampai = kontrol ?? tambahHari(dari, 13);
    api<Ketersediaan>(`/jadwal/ketersediaan?poli=${d.poli!.kode}&penjamin=${d.penjamin!.kode}&dari=${dari}&sampai=${sampai}`, { publik: true })
      .then((k) => {
        setData(k);
        setTgl((t) => t ?? k.sesi.find((s) => s.bisaDipesan)?.tanggal ?? k.sesi[0]?.tanggal ?? null);
      })
      .catch((e) => setGalat(e.message));
  }, [d.poli, d.penjamin, kontrol]);

  const hari = useMemo(() => {
    const dari = kontrol ?? hariIniWib();
    const jml = kontrol ? 1 : 14;
    return Array.from({ length: jml }, (_, i) => {
      const t = tambahHari(dari, i);
      const sesi = data?.sesi.filter((s) => s.tanggal === t) ?? [];
      return { t, sesi, bisa: sesi.some((s) => s.bisaDipesan) };
    });
  }, [data, kontrol]);

  if (galat) return <Pesan>{galat}</Pesan>;
  if (!data) return <Memuat teks="Mencari jadwal & sisa kuota…" />;
  const sesiHari = hari.find((h) => h.t === tgl)?.sesi ?? [];
  const hariLain = hari.find((h) => h.bisa && h.t !== tgl);
  const nama = (t: string) => new Intl.DateTimeFormat('id-ID', { weekday: 'short', timeZone: 'UTC' }).format(new Date(t + 'T00:00:00Z'));

  return (
    <div className="flex flex-col gap-5">
      {galatAwal && <Pesan>{galatAwal}</Pesan>}
      {kontrol && <Pesan jenis="info">Surat kontrol hanya berlaku pada {tanggalPanjang(kontrol)}.</Pesan>}
      <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 md:mx-0 md:flex-wrap md:px-0" role="listbox" aria-label="Tanggal">
        {hari.map((h) => (
          <button
            key={h.t}
            role="option"
            aria-selected={h.t === tgl}
            disabled={h.sesi.length === 0}
            onClick={() => setTgl(h.t)}
            className={`tgl-chip ${h.t === tgl ? 'pilih' : ''}`}
            title={h.sesi.length === 0 ? 'Tidak ada praktik' : h.bisa ? undefined : 'Semua sesi penuh/tutup'}
          >
            {nama(h.t)}
            <b>{Number(h.t.slice(8))}</b>
          </button>
        ))}
      </div>
      {tgl && <h2 className="text-[16px] font-bold text-tinta-2">{tanggalPanjang(tgl)}</h2>}
      <div className="grid gap-3 lg:grid-cols-2">
        {sesiHari.length === 0 && <p className="text-[16px] text-tinta-2">Tidak ada dokter praktik di hari ini. Pilih tanggal lain.</p>}
        {sesiHari.map((s) => {
          const dipilih = d.sesi?.sesiId === s.sesiId;
          const label = s.sisa === 1 ? 'Tinggal 1' : `Sisa ${s.sisa} dari ${s.kuotaOnline}`;
          return (
            <div key={s.sesiId} className={s.bisaDipesan ? 'karcis-bayang' : ''}>
              <button
                disabled={!s.bisaDipesan}
                onClick={() => pilih(s)}
                className={`potongan h-full ${dipilih ? 'dipilih' : ''} ${s.bisaDipesan ? '' : 'tutup'}`}
                aria-pressed={dipilih}
              >
                <div className="baris">
                  <b className="dr">{s.dokter.nama}</b>
                  <i />
                  <b className="num">
                    {jam(s.jamMulai)}–{s.selesaiTentatif ? 'selesai' : jam(s.jamSelesai)}
                  </b>
                </div>
                <span className="sisa">
                  {s.bisaDipesan ? (
                    <>
                      <Pips sisa={s.sisa} kuota={s.kuotaOnline} />
                      <span className={s.sisa === 1 ? 'font-extrabold text-tinta' : ''}>{label}</span>
                    </>
                  ) : (
                    <span>
                      {s.alasan}
                      {hariLain && s.alasan?.includes('penuh') ? ` · coba ${nama(hariLain.t)} ${Number(hariLain.t.slice(8))}` : ''}
                    </span>
                  )}
                  {s.jenisKlinik !== 'REGULER' && <span className="text-tinta-3">· {s.jenisKlinik === 'EKSEKUTIF' ? 'Poli Eksekutif' : 'Sunday Clinic'}</span>}
                  {dipilih && (
                    <span className="ml-auto inline-flex items-center gap-1 rounded-[4px] bg-navy px-2 py-0.5 text-[12px] font-extrabold text-white">
                      <Ikon nama="centang" className="h-3.5 w-3.5" strokeWidth={3} />
                      Dipilih
                    </span>
                  )}
                </span>
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ───────────── Langkah 5: ringkasan ───────────── */

function LangkahRingkasan({ d, simpan, kirim, sibuk, galat, ubah }: { d: Draf; simpan: (x: Partial<Draf>) => void; kirim: () => void; sibuk: boolean; galat: string | null; ubah: string | null }) {
  return (
    <div className="flex flex-col gap-5">
      <div className="md:hidden">
        <KarcisSementara d={d} />
      </div>
      {!ubah && (
        <Field label="Keluhan (boleh dikosongkan)" bantu="Membantu dokter menyiapkan pemeriksaan">
          <textarea className="kotak" maxLength={500} value={d.keluhan ?? ''} onChange={(e) => simpan({ keluhan: e.target.value })} />
        </Field>
      )}
      <Pesan jenis="info">
        <ul className="flex flex-col gap-1">
          <li>Check-in di kiosk lantai 1 mulai 60 menit sebelum perkiraan jam dilayani.</li>
          {d.penjamin?.jenis === 'BPJS' && <li>Bawa kartu BPJS/KTP asli dan surat rujukan bila ada.</li>}
          {d.pasien?.statusVerifikasi !== 'TERVERIFIKASI' && <li>Pasien baru: bawa KTP/KK asli untuk verifikasi di loket.</li>}
          <li>Batal paling lambat 2 jam sebelum jadwal lewat menu Karcis.</li>
        </ul>
      </Pesan>
      {galat && <Pesan>{galat}</Pesan>}
      <button className="tombol tombol-isi w-full md:w-auto md:self-start" disabled={sibuk} onClick={kirim}>
        {sibuk ? 'Mencetak karcis…' : ubah ? 'Pindahkan jadwal' : 'Daftar sekarang'}
      </button>
    </div>
  );
}

/* ───────────── Halaman ───────────── */

function AlurDaftar() {
  const router = useRouter();
  const sp = useSearchParams();
  const ubah = sp.get('ubah');
  const langkah = (URUTAN.includes(sp.get('l') as Langkah) ? sp.get('l') : ubah ? 'jadwal' : 'pasien') as Langkah;
  const [d, setD] = useState<Draf>({});
  const [siap, setSiap] = useState(false);
  const [sibuk, setSibuk] = useState(false);
  const [galat, setGalat] = useState<{ langkah: Langkah; pesan: string } | null>(null);

  // Muat draf; dalam mode ubah, isi dari booking lama.
  useEffect(() => {
    if (!ubah) {
      setD(bacaDraf());
      setSiap(true);
      return;
    }
    (async () => {
      const b = await api<Booking>(`/booking/${ubah}`);
      const [pasien, poli, penjamin] = await Promise.all([
        api<Pasien[]>('/akun/pasien'),
        api<Poli[]>('/poli', { publik: true }),
        api<Penjamin[]>('/penjamin', { publik: true }),
      ]);
      let rujukan: Rujukan | undefined;
      if (b.penjamin.jenis === 'BPJS') {
        const info = await api<InfoBpjs>(`/akun/pasien/${b.pasien.id}/bpjs`);
        rujukan = info.rujukan.find((r) => r.noRujukan === (b.noRujukan ?? b.noSuratKontrol));
      }
      setD({
        pasien: pasien.find((p) => p.id === b.pasien.id),
        poli: poli.find((p) => p.kode === b.layanan?.poli.kode),
        penjamin: penjamin.find((p) => p.kode === b.penjamin.kode),
        rujukan,
      });
      setSiap(true);
    })().catch((e) => {
      setGalat({ langkah: 'jadwal', pesan: e.message });
      setSiap(true);
    });
  }, [ubah]);

  const simpan = useCallback(
    (x: Partial<Draf>) =>
      setD((lama) => {
        const baru = { ...lama, ...x };
        if (!ubah) sessionStorage.setItem(KUNCI_DRAF, JSON.stringify(baru));
        return baru;
      }),
    [ubah],
  );

  const ke = useCallback(
    (l: Langkah) => {
      setGalat(null);
      router.push(`/daftar?${ubah ? `ubah=${ubah}&` : ''}l=${l}`);
    },
    [router, ubah],
  );

  // Langkah yang butuh data sebelumnya dikembalikan ke langkah yang kurang.
  useEffect(() => {
    if (!siap) return;
    const butuh: [Langkah, boolean][] = [
      ['poli', !!d.pasien],
      ['penjamin', !!d.poli],
      ['jadwal', !!d.penjamin],
      ['ringkasan', !!d.sesi],
    ];
    const i = URUTAN.indexOf(langkah);
    const kurang = butuh.find(([l, ok], idx) => !ok && idx < i);
    if (kurang) router.replace(`/daftar?${ubah ? `ubah=${ubah}&` : ''}l=${URUTAN[URUTAN.indexOf(kurang[0]) - 1]}`);
  }, [siap, d, langkah, router, ubah]);

  async function kirim() {
    setSibuk(true);
    setGalat(null);
    try {
      const b = ubah
        ? await api<Booking>(`/booking/${ubah}/ubah-jadwal`, { body: { sesiId: d.sesi!.sesiId } })
        : await api<Booking>('/booking/poli', {
            body: {
              pasienId: d.pasien!.id,
              sesiId: d.sesi!.sesiId,
              penjamin: d.penjamin!.kode,
              noRujukan: d.rujukan?.noRujukan,
              noPolis: d.noPolis || undefined,
              keluhan: d.keluhan || undefined,
            },
          });
      sessionStorage.removeItem(KUNCI_DRAF);
      router.replace(`/karcis/${b.kodeBooking}?baru=1`);
    } catch (e) {
      const g = e instanceof GalatApi ? e : new GalatApi(0, 'GALAT', 'Pendaftaran gagal. Coba lagi.');
      if (['KUOTA_PENUH', 'SESI_TIDAK_TERSEDIA', 'TANGGAL_KONTROL'].includes(g.kode)) {
        simpan({ sesi: undefined });
        setGalat({ langkah: 'jadwal', pesan: g.message });
        router.push(`/daftar?${ubah ? `ubah=${ubah}&` : ''}l=jadwal`);
      } else if (g.kode.startsWith('BPJS') || g.kode.startsWith('RUJUKAN')) {
        setGalat({ langkah: 'penjamin', pesan: g.message });
        router.push('/daftar?l=penjamin');
      } else {
        setGalat({ langkah: 'ringkasan', pesan: g.message });
      }
      setSibuk(false);
    }
  }

  const nomor = URUTAN.indexOf(langkah) + 1;
  const galatDi = (l: Langkah) => (galat?.langkah === l ? galat.pesan : null);
  const sebelumnya = langkah === 'pasien' || (ubah && langkah === 'jadwal') ? (ubah ? `/karcis/${ubah}` : '/') : true;

  return (
    <Halaman judul={ubah ? 'Pindah jadwal' : JUDUL[langkah]} kembali={sebelumnya} lebar="lebar" judulWeb={false}>
      <div className="grid gap-10 pt-1 md:grid-cols-[1fr_360px] md:pt-10">
        <section className="flex min-w-0 flex-col gap-5">
          <div>
            <div className="mb-2 flex items-center gap-3 text-[14px] font-bold text-tinta-3">
              {ubah ? `Pindah jadwal karcis ${ubah}` : `Langkah ${nomor} dari ${URUTAN.length}`}
            </div>
            {!ubah && (
              <div className="flex gap-1" aria-hidden="true">
                {URUTAN.map((l, i) => (
                  <i key={l} className={`h-1 flex-1 rounded-full ${i < nomor ? 'bg-navy' : 'bg-garis'}`} />
                ))}
              </div>
            )}
            <h1 className="mt-5 hidden text-[32px] font-extrabold leading-tight tracking-[-.02em] text-navy-900 md:block">{ubah ? 'Pilih jadwal baru' : JUDUL[langkah]}</h1>
            {d.poli && langkah !== 'poli' && langkah !== 'pasien' && (
              <p className="mt-2 text-[15px] text-tinta-2">
                {d.pasien?.nama} · Poli {d.poli.nama}
              </p>
            )}
          </div>

          {!siap ? (
            <Memuat />
          ) : langkah === 'pasien' ? (
            <LangkahPasien
              d={d}
              pilih={(p) => {
                simpan({ pasien: p, penjamin: undefined, rujukan: undefined, sesi: undefined });
                ke('poli');
              }}
            />
          ) : langkah === 'poli' ? (
            <LangkahPoli
              d={d}
              pilih={(p) => {
                simpan({ poli: p, rujukan: undefined, sesi: undefined });
                ke('penjamin');
              }}
            />
          ) : langkah === 'penjamin' ? (
            <LangkahPenjamin d={d} simpan={simpan} lanjut={() => ke('jadwal')} galatAwal={galatDi('penjamin')} />
          ) : langkah === 'jadwal' ? (
            <>
              <LangkahJadwal d={d} pilih={(s) => simpan({ sesi: s })} galatAwal={galatDi('jadwal')} />
              <div className="sticky bottom-0 -mx-4 bg-gradient-to-t from-layar from-70% to-transparent px-4 pb-4 pt-6 md:static md:mx-0 md:bg-none md:p-0">
                <button className="tombol tombol-isi w-full md:w-auto" disabled={!d.sesi} onClick={() => ke('ringkasan')}>
                  Lanjut ke ringkasan
                </button>
              </div>
            </>
          ) : (
            <LangkahRingkasan d={d} simpan={simpan} kirim={kirim} sibuk={sibuk} galat={galatDi('ringkasan')} ubah={ubah} />
          )}
        </section>

        <aside className="hidden md:block">
          <div className="sticky top-[104px]">
            <KarcisSementara d={d} />
          </div>
        </aside>
      </div>
    </Halaman>
  );
}

export default function HalamanDaftar() {
  return (
    <Suspense>
      <AlurDaftar />
    </Suspense>
  );
}
