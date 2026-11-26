'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Ikon, Memuat, Pesan } from '@firdaus/ui';
import { BilahAtas } from '@/components/kerangka';
import { PilihPoli } from '@/components/pilih-poli';
import { useSesi, useSnackbar } from '@/components/penyedia';
import { api, pesanGalat } from '@/lib/api';
import { jam, jamWib } from '@/lib/format';
import { useRealtime } from '@/lib/realtime';
import type { Papan, SesiPapan, Stub } from '@/lib/tipe';
import { menitSejak, useJamServer } from '@/lib/waktu';

type Aksi = 'panggil-ulang' | 'lewati' | 'layani' | 'selesai' | 'tidak-hadir' | 'check-in';

const LABEL_AKSI: Record<Aksi, string> = {
  'panggil-ulang': 'Panggil ulang',
  lewati: 'Lewati',
  layani: 'Mulai periksa',
  selesai: 'Selesai',
  'tidak-hadir': 'Tidak hadir',
  'check-in': 'Check-in di sini',
};

function aksiUntuk(s: Stub): Aksi[] {
  switch (s.status) {
    case 'TERJADWAL':
      return ['check-in'];
    case 'DIPANGGIL':
      return ['layani', 'panggil-ulang', 'lewati', 'tidak-hadir'];
    case 'DILAYANI':
      return ['selesai'];
    case 'CHECK_IN':
      return ['tidak-hadir'];
    default:
      return [];
  }
}

const sumberTeks = (s: string) => ({ APP: 'app', WEB: 'web', LOKET: 'loket', MOBILE_JKN: 'Mobile JKN' })[s] ?? s.toLowerCase();

export default function HalamanAntrean() {
  const { sesi: login } = useSesi();
  const snack = useSnackbar();
  const kini = useJamServer(20_000);
  const [poli, setPoli] = useState<string | null>(null);
  const [papan, setPapan] = useState<Papan | null>(null);
  const [galat, setGalat] = useState<string | null>(null);
  const [sesiId, setSesiId] = useState<string | null>(null);
  const [terbuka, setTerbuka] = useState<string | null>(null);
  const [sibuk, setSibuk] = useState<string | null>(null);
  const [baruDipanggil, setBaruDipanggil] = useState<string | null>(null);
  const permintaan = useRef(0);

  // Poli awal: poli perawat yang masuk, atau Penyakit Dalam.
  useEffect(() => {
    if (poli || !login) return;
    const dariTautan = new URLSearchParams(window.location.search).get('poli');
    if (dariTautan) setPoli(dariTautan.toUpperCase());
    else if (login.petugas.poliId) {
      api<{ poli: { kode: string } | null }>('/auth/petugas/saya')
        .then((s) => setPoli(s.poli?.kode ?? 'PD'))
        .catch(() => setPoli('PD'));
    } else setPoli('PD');
  }, [login, poli]);

  const muat = useCallback(async () => {
    if (!poli) return;
    const nomor = ++permintaan.current;
    try {
      const p = await api<Papan>(`/admin/antrean/${poli}`);
      if (nomor !== permintaan.current) return;
      setPapan(p);
      setGalat(null);
    } catch (e) {
      if (nomor === permintaan.current) setGalat(pesanGalat(e));
    }
  }, [poli]);

  useEffect(() => {
    setPapan(null);
    setSesiId(null);
    muat();
  }, [muat]);

  const terhubung = useRealtime(poli ? [`poli:${poli}`] : [], () => muat());

  // Sesi aktif: pilihan petugas, atau sesi yang sedang berjalan / punya pasien menunggu.
  const sesi: SesiPapan | null = useMemo(() => {
    if (!papan?.sesi.length) return null;
    return (
      papan.sesi.find((s) => s.sesiId === sesiId) ??
      papan.sesi.find((s) => s.berjalan) ??
      papan.sesi.find((s) => s.lajur.menunggu.length || s.lajur.dipanggil.length) ??
      papan.sesi.find((s) => s.lajur.belum.length) ??
      papan.sesi[0]
    );
  }, [papan, sesiId]);

  async function jalankan(kunci: string, jalur: string, pesanBerhasil?: (p: SesiPapan) => string) {
    setSibuk(kunci);
    try {
      const hasil = await api<SesiPapan | Record<string, unknown>>(jalur, { body: {} });
      if (hasil && 'lajur' in hasil) {
        const s = hasil as SesiPapan;
        setPapan((p) => (p ? { ...p, sesi: p.sesi.map((x) => (x.sesiId === s.sesiId ? s : x)) } : p));
        if (pesanBerhasil) snack({ pesan: pesanBerhasil(s) });
      } else {
        await muat();
      }
      return true;
    } catch (e) {
      snack({ pesan: pesanGalat(e), jenis: 'galat' });
      return false;
    } finally {
      setSibuk(null);
    }
  }

  async function panggilBerikutnya() {
    if (!sesi) return;
    const nomor = sesi.berikutnya;
    const berhasil = await jalankan('panggil', `/admin/antrean/sesi/${sesi.sesiId}/panggil-berikutnya`, () => `${nomor} dipanggil ke ${ruang}. TV & HP pasien ikut berubah.`);
    if (berhasil && nomor) {
      const kode = sesi.lajur.menunggu[0]?.kodeBooking ?? null;
      setBaruDipanggil(kode);
      setTimeout(() => setBaruDipanggil(null), 1200);
    }
  }

  async function aksiStub(s: Stub, aksi: Aksi) {
    const ok = await jalankan(`${s.kodeBooking}:${aksi}`, `/admin/antrean/booking/${s.kodeBooking}/${aksi}`);
    if (ok) {
      setTerbuka(null);
      const teks: Record<Aksi, string> = {
        'panggil-ulang': `${s.nomorAntrean} dipanggil ulang.`,
        lewati: `${s.nomorAntrean} dilewati, kembali ke antrean setelah beberapa nomor.`,
        layani: `${s.nomorAntrean} sedang diperiksa.`,
        selesai: `${s.nomorAntrean} selesai diperiksa.`,
        'tidak-hadir': `${s.nomorAntrean} ditandai tidak hadir.`,
        'check-in': `${s.nama} sudah check-in.`,
      };
      snack({ pesan: teks[aksi] });
    }
  }

  // Pintasan keyboard: tombol N memanggil nomor berikutnya (tidak aktif saat mengetik).
  const panggilRef = useRef(panggilBerikutnya);
  panggilRef.current = panggilBerikutnya;
  useEffect(() => {
    const tekan = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (e.key.toLowerCase() !== 'n' || e.ctrlKey || e.metaKey || e.altKey || /INPUT|SELECT|TEXTAREA/.test(t.tagName)) return;
      e.preventDefault();
      panggilRef.current();
    };
    window.addEventListener('keydown', tekan);
    return () => window.removeEventListener('keydown', tekan);
  }, []);

  const ruang = papan?.poli.lokasi?.split('·').pop()?.trim() ?? 'ruang periksa';
  const dipanggilSekarang = sesi?.lajur.dipanggil.find((s) => s.status === 'DIPANGGIL') ?? null;

  function keterangan(s: Stub): string {
    if (s.status === 'TERJADWAL' || s.status === 'MENUNGGU_BAYAR') return s.estimasiJam ? `± ${jam(s.estimasiJam)}` : '';
    if (s.status === 'CHECK_IN') return s.dilewati ? `dilewati ${s.jumlahPanggil}×` : `tunggu ${menitSejak(s.checkInPada, kini) ?? '–'} mnt`;
    if (s.status === 'DIPANGGIL') return s.dipanggilPada ? `dipanggil ${jamWib(s.dipanggilPada)}` : 'dipanggil';
    if (s.status === 'DILAYANI') return `diperiksa ${menitSejak(s.mulaiLayanPada, kini) ?? '–'} mnt`;
    if (s.status === 'TIDAK_HADIR') return 'tidak hadir';
    return s.selesaiPada ? jamWib(s.selesaiPada) : '';
  }

  function bawah(s: Stub, indeks: number) {
    const kiri =
      s.status === 'DIPANGGIL' || s.status === 'DILAYANI'
        ? `Ke ${ruang}`
        : s.status === 'SELESAI' && s.mulaiLayanPada && s.selesaiPada
          ? `diperiksa ${Math.round((new Date(s.selesaiPada).getTime() - new Date(s.mulaiLayanPada).getTime()) / 60000)} mnt`
          : `${s.penjamin}${s.noSep && s.status === 'CHECK_IN' ? ' · SEP terbit' : ` · ${sumberTeks(s.sumber)}`}`;
    let kanan: React.ReactNode = null;
    if (s.status === 'CHECK_IN' && indeks === 0 && !s.dilewati) kanan = <span className="st st-wadah">berikutnya</span>;
    else if (s.pasienBaru && s.status !== 'SELESAI') kanan = <span className="st st-navy">pasien baru</span>;
    else if (s.status === 'DILAYANI') kanan = <span className="st st-wadah">sedang diperiksa</span>;
    else if (s.status === 'DIPANGGIL') kanan = <span>{s.jumlahPanggil}× panggil</span>;
    else if (s.status === 'TERJADWAL') kanan = <span>belum datang</span>;
    else if (s.status === 'CHECK_IN' && s.checkInPada) kanan = <span>check-in {jamWib(s.checkInPada)}</span>;
    else if (s.status === 'SELESAI') kanan = <span>{s.penjamin === 'BPJS' ? 'task 5 terkirim' : s.penjamin}</span>;
    else if (s.status === 'TIDAK_HADIR') kanan = <span className="st st-abu">tidak hadir</span>;
    return (
      <div className="mt">
        <span>{kiri}</span>
        {kanan}
      </div>
    );
  }

  function lajur(judul: string, isi: Stub[], maks?: number) {
    const tampil = maks ? isi.slice(0, maks) : isi;
    return (
      <section key={judul} className="min-w-0" aria-label={judul}>
        <h2 className="mx-1 mb-[10px] mt-0 flex justify-between text-[14px] font-extrabold text-tinta-2">
          {judul} <b className="num text-navy-900">{isi.length}</b>
        </h2>
        <ul className="m-0 flex list-none flex-col gap-[10px] p-0">
          {tampil.map((s, i) => {
            const aksi = aksiUntuk(s);
            const buka = terbuka === s.kodeBooking;
            const kelas = `stub ${s.status === 'DIPANGGIL' ? 'panggil' : ''} ${s.status === 'SELESAI' || s.status === 'TIDAK_HADIR' ? 'selesai' : ''} ${buka ? 'terbuka' : ''} ${baruDipanggil === s.kodeBooking ? 'stub-masuk' : ''}`;
            const badan = (
              <>
                <div className="r1">
                  <span className="no">{s.nomorAntrean ?? '—'}</span>
                  <i aria-hidden="true" />
                  <span className="w">{keterangan(s)}</span>
                </div>
                <div className="nm">{s.nama}</div>
                {bawah(s, i)}
              </>
            );
            return (
              <li key={s.kodeBooking}>
                {aksi.length ? (
                  <button type="button" className={kelas} aria-expanded={buka} onClick={() => setTerbuka(buka ? null : s.kodeBooking)}>
                    {badan}
                  </button>
                ) : (
                  <div className={kelas}>{badan}</div>
                )}
                {buka && (
                  <div className="flex flex-wrap gap-2 px-1 pb-1 pt-2">
                    {aksi.map((a, j) => (
                      <button
                        key={a}
                        type="button"
                        className={`tombol ${j === 0 ? 'tombol-isi' : 'tombol-tonal'} !min-h-10 !px-4 !text-[14px]`}
                        disabled={sibuk !== null}
                        onClick={() => aksiStub(s, a)}
                      >
                        {sibuk === `${s.kodeBooking}:${a}` ? 'Memproses…' : LABEL_AKSI[a]}
                      </button>
                    ))}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
        {maks && isi.length > maks && <p className="mx-1 mt-2 text-[13px] font-bold text-tinta-3">+{isi.length - maks} karcis lainnya</p>}
        {!isi.length && <p className="mx-1 mt-1 text-[14px] text-tinta-3">Kosong</p>}
      </section>
    );
  }

  return (
    <>
      <BilahAtas
        judul="Antrean poli"
        kanan={
          <span className={`hidden items-center gap-2 text-[13px] font-bold lg:flex ${terhubung ? 'text-tinta-3' : 'text-merah'}`} role="status">
            <i className={`h-2 w-2 rounded-full ${terhubung ? 'bg-navy' : 'bg-merah'}`} aria-hidden="true" />
            {terhubung ? 'Langsung' : 'Menyambung ulang…'}
          </span>
        }
      >
        {poli && (
          <PilihPoli
            nilai={poli}
            onPilih={(k) => {
              setPoli(k);
              setTerbuka(null);
            }}
          />
        )}
      </BilahAtas>

      {galat && <Pesan>{galat}</Pesan>}
      {!papan && !galat && <Memuat teks="Memuat papan antrean…" />}

      {papan && !papan.sesi.length && (
        <div className="panel px-6 py-10 text-center">
          <p className="m-0 text-[18px] font-extrabold text-navy-900">Tidak ada praktik {papan.poli.nama} hari ini</p>
          <p className="m-0 mt-1 text-tinta-2">Pilih poli lain di atas, atau lihat jadwal mingguan di menu Jadwal.</p>
        </div>
      )}

      {papan && sesi && (
        <>
          {papan.sesi.length > 1 && (
            <div className="flex flex-wrap gap-2" role="group" aria-label="Sesi praktik hari ini">
              {papan.sesi.map((s) => (
                <button
                  key={s.sesiId}
                  type="button"
                  className={`chip ${s.sesiId === sesi.sesiId ? 'chip-pilih' : ''}`}
                  aria-pressed={s.sesiId === sesi.sesiId}
                  onClick={() => {
                    setSesiId(s.sesiId);
                    setTerbuka(null);
                  }}
                >
                  <span className="num">{jam(s.jamMulai)}</span> {s.dokter.nama.replace(/,.*$/, '')}
                  {s.berjalan && <span className="st st-navy !h-5 !px-[6px]">berjalan</span>}
                </button>
              ))}
            </div>
          )}

          <section className="panel grid items-center gap-5 px-5 py-[14px] lg:grid-cols-[minmax(220px,1fr)_auto]" aria-label="Sesi aktif">
            <div>
              <b className="block text-[17px] leading-[1.3] text-navy-900">
                {sesi.dokter.nama} · {ruang}
                {sesi.dokter.pengganti && <span className="st st-navy ml-2 align-middle">pengganti</span>}
              </b>
              <span className="num block text-[14px] text-tinta-2">
                Sesi {jam(sesi.jamMulai)}–{jam(sesi.jamSelesai)} · {sesi.terdaftar} terdaftar · rata-rata periksa {sesi.rataLayanMenit} mnt
                {sesi.status === 'SELESAI' && ' · sesi sudah ditutup'}
              </span>
            </div>
            <div className="flex flex-wrap items-center justify-end gap-3">
              <span className="penanda">Sedang dipanggil</span>
              <span className="nomor-tukar h-11" aria-live="polite">
                <b key={sesi.sedangDipanggil ?? 'kosong'} className="nomor text-[40px]">
                  {sesi.sedangDipanggil ?? '—'}
                </b>
              </span>
              <button
                type="button"
                className="tombol tombol-tonal"
                disabled={!dipanggilSekarang || sibuk !== null}
                onClick={() => dipanggilSekarang && aksiStub(dipanggilSekarang, 'panggil-ulang')}
              >
                <Ikon nama="pengeras" />
                Panggil ulang
              </button>
              <button
                type="button"
                className="tombol tombol-isi !min-h-14 !rounded-[28px] !px-7 !text-[17px] !font-extrabold"
                disabled={!sesi.berikutnya || sibuk !== null}
                onClick={panggilBerikutnya}
                aria-keyshortcuts="N"
                title="Pintasan: tombol N"
              >
                {sibuk === 'panggil' ? 'Memanggil…' : sesi.berikutnya ? (
                  <>
                    Panggil berikutnya · <span className="num">{sesi.berikutnya}</span>
                  </>
                ) : (
                  'Belum ada yang menunggu'
                )}
              </button>
            </div>
          </section>

          <div className="grid min-h-0 flex-1 grid-cols-2 gap-4 xl:grid-cols-4">
            {lajur('Belum check-in', sesi.lajur.belum, 8)}
            {lajur('Menunggu dipanggil', sesi.lajur.menunggu)}
            {lajur('Dipanggil & diperiksa', sesi.lajur.dipanggil)}
            {lajur('Selesai', sesi.lajur.selesai, 6)}
          </div>
        </>
      )}
    </>
  );
}
