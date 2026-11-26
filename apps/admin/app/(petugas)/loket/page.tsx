'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { Baris, Ikon, Karcis, Memuat, Pesan, StatusChip } from '@firdaus/ui';
import { BilahAtas } from '@/components/kerangka';
import { useSnackbar } from '@/components/penyedia';
import { api, pesanGalat } from '@/lib/api';
import { jamWib, ruangTeks, tanggalPanjang, tanggalPendek } from '@/lib/format';
import type { CheckInGagal, HasilCari, Kandidat, Loket, PasienBaru, PasienGanda } from '@/lib/tipe';

type Pilihan = { jenis: 'ganda'; data: PasienGanda } | { jenis: 'baru'; data: PasienBaru } | { jenis: 'gagal'; data: CheckInGagal } | { jenis: 'cari'; data: HasilCari };

const LABEL_ALASAN: Record<string, string> = {
  BELUM_DIBUKA: 'terlalu awal',
  BUKAN_HARI_INI: 'bukan hari ini',
  SESI_BERAKHIR: 'sesi berakhir',
  BELUM_BAYAR: 'belum bayar',
  TIDAK_AKTIF: 'tidak aktif',
};

const tglLahir = (iso: string) => tanggalPanjang(iso).split(', ')[1] ?? iso;
const kunci = (p: Pilihan) => `${p.jenis}:${'id' in p.data ? p.data.id : p.data.kodeBooking}`;

export default function HalamanLoket() {
  const snack = useSnackbar();
  const [loket, setLoket] = useState<Loket | null>(null);
  const [galat, setGalat] = useState<string | null>(null);
  const [pilih, setPilih] = useState<Pilihan | null>(null);
  const [q, setQ] = useState('');
  const [hasilCari, setHasilCari] = useState<HasilCari[] | null>(null);
  const [sibuk, setSibuk] = useState<string | null>(null);
  const jeda = useRef<ReturnType<typeof setTimeout>>(undefined);

  const muat = useCallback(async () => {
    try {
      const l = await api<Loket>('/admin/loket');
      setLoket(l);
      setGalat(null);
      return l;
    } catch (e) {
      setGalat(pesanGalat(e));
      return null;
    }
  }, []);

  useEffect(() => {
    muat().then((l) => {
      if (!l) return;
      if (l.ganda[0]) setPilih({ jenis: 'ganda', data: l.ganda[0] });
      else if (l.baru[0]) setPilih({ jenis: 'baru', data: l.baru[0] });
      else if (l.checkInGagal[0]) setPilih({ jenis: 'gagal', data: l.checkInGagal[0] });
    });
  }, [muat]);

  useEffect(() => {
    clearTimeout(jeda.current);
    if (q.trim().length < 3) {
      setHasilCari(null);
      return;
    }
    jeda.current = setTimeout(async () => {
      try {
        setHasilCari(await api<HasilCari[]>(`/admin/cari?q=${encodeURIComponent(q.trim())}`));
      } catch (e) {
        snack({ pesan: pesanGalat(e), jenis: 'galat' });
      }
    }, 300);
  }, [q, snack]);

  async function verifikasi(pasienId: string, noRm?: string) {
    setSibuk(noRm ?? 'baru');
    try {
      const r = await api<{ pesan: string }>(`/admin/pasien/${pasienId}/verifikasi`, { body: noRm ? { noRm } : {} });
      snack({ pesan: r.pesan });
      const l = await muat();
      setPilih(l?.ganda[0] ? { jenis: 'ganda', data: l.ganda[0] } : l?.baru[0] ? { jenis: 'baru', data: l.baru[0] } : null);
    } catch (e) {
      snack({ pesan: pesanGalat(e), jenis: 'galat' });
    } finally {
      setSibuk(null);
    }
  }

  async function checkInLoket(kode: string) {
    setSibuk('checkin');
    try {
      const r = await api<{ nomorAntrean: string; nama: string; ruang: string }>(`/admin/antrean/booking/${kode}/check-in`, { body: {} });
      snack({ pesan: `${r.nama} sudah check-in · ${r.nomorAntrean} ke ${ruangTeks(r.ruang)}.` });
      await muat();
      if (hasilCari) setHasilCari(await api<HasilCari[]>(`/admin/cari?q=${encodeURIComponent(q.trim())}`));
      setPilih(null);
    } catch (e) {
      snack({ pesan: pesanGalat(e), jenis: 'galat' });
    } finally {
      setSibuk(null);
    }
  }

  const aktif = (p: Pilihan) => Boolean(pilih && kunci(pilih) === kunci(p));

  const grup = (judul: string, jumlah: number) => (
    <div className="flex justify-between px-4 pb-1 pt-3 text-[13px] font-extrabold text-tinta-3">
      <span>{judul}</span>
      <span className="num">{jumlah}</span>
    </div>
  );

  return (
    <>
      <BilahAtas judul="Loket admisi">
        <label className="flex h-11 w-full max-w-[340px] items-center gap-2 rounded-full bg-white px-4 text-tinta-3 shadow-[inset_0_0_0_1px_#A9B2C1] focus-within:shadow-[inset_0_0_0_2px_#1C3968]">
          <Ikon nama="cari" className="h-[18px] w-[18px] flex-none" />
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Kode booking, nama, NIK, No. RM…"
            aria-label="Cari booking"
            className="h-full w-full bg-transparent text-[14px] text-tinta outline-none placeholder:text-tinta-3"
          />
        </label>
      </BilahAtas>
      {galat && <Pesan>{galat}</Pesan>}
      {!loket && !galat && <Memuat teks="Memuat daftar tugas loket…" />}

      {loket && (
        <div className="grid min-h-0 flex-1 items-start gap-[18px] lg:grid-cols-[340px_minmax(0,1fr)]">
          <nav className="panel overflow-hidden pb-2" aria-label="Daftar tugas loket">
            {hasilCari ? (
              <>
                {grup(`Hasil pencarian "${q.trim()}"`, hasilCari.length)}
                <ul className="m-0 list-none p-0">
                  {hasilCari.map((h) => (
                    <Tugas
                      key={h.kodeBooking}
                      aktif={aktif({ jenis: 'cari', data: h })}
                      onPilih={() => setPilih({ jenis: 'cari', data: h })}
                      judul={h.nama}
                      label={<span className="st st-navy num">{h.kodeBooking}</span>}
                      ket={`${h.poli} · ${tanggalPendek(h.tanggal)}${h.nomorAntrean ? ` · ${h.nomorAntrean}` : ''}`}
                    />
                  ))}
                </ul>
                {!hasilCari.length && <p className="m-0 px-4 py-3 text-[14px] text-tinta-3">Tidak ada booking yang cocok.</p>}
              </>
            ) : (
              <ul className="m-0 list-none p-0">
                {grup('Kemungkinan data ganda', loket.ganda.length)}
                {loket.ganda.map((g) => (
                  <Tugas
                    key={g.id}
                    aktif={aktif({ jenis: 'ganda', data: g })}
                      onPilih={() => setPilih({ jenis: 'ganda', data: g })}
                    judul={g.nama}
                    label={<span className="st st-wadah">{g.kandidat.length} rekam medis</span>}
                    ket={`NIK ${g.nikSamaran ?? '–'} · lahir ${tglLahir(g.tglLahir)}`}
                  />
                ))}
                {grup('Verifikasi pasien baru', loket.baru.length)}
                {loket.baru.map((b) => (
                  <Tugas
                    key={b.id}
                    aktif={aktif({ jenis: 'baru', data: b })}
                      onPilih={() => setPilih({ jenis: 'baru', data: b })}
                    judul={b.nama}
                    label={<span className="st st-navy">{b.bookingTerdekat ? tanggalPendek(b.bookingTerdekat.tanggal) : 'belum booking'}</span>}
                    ket={`${b.akunNoHp ? 'Daftar dari aplikasi' : 'Daftar di loket'} · KTP belum dicek`}
                  />
                ))}
                {grup('Check-in gagal di kiosk', loket.checkInGagal.length)}
                {loket.checkInGagal.map((g) => (
                  <Tugas
                    key={g.kodeBooking + g.waktu}
                    aktif={aktif({ jenis: 'gagal', data: g })}
                      onPilih={() => setPilih({ jenis: 'gagal', data: g })}
                    judul={g.kodeBooking}
                    label={<span className="st st-merah">{LABEL_ALASAN[g.alasan] ?? g.alasan.toLowerCase()}</span>}
                    ket={`Kiosk lobi · ${jamWib(g.waktu)}`}
                  />
                ))}
                {!loket.ganda.length && !loket.baru.length && !loket.checkInGagal.length && (
                  <p className="m-0 px-4 py-3 text-[14px] text-tinta-3">Tidak ada tugas. Semua data pasien sudah terverifikasi.</p>
                )}
              </ul>
            )}
          </nav>

          <section className="panel flex min-h-[420px] flex-col gap-4 px-[22px] py-[18px]" aria-live="polite">
            {!pilih && <p className="m-auto text-[15px] text-tinta-3">Pilih tugas di sebelah kiri untuk melihat rinciannya.</p>}
            {pilih?.jenis === 'ganda' && <Ganda p={pilih.data} sibuk={sibuk} onPakai={(rm) => verifikasi(pilih.data.id, rm)} />}
            {pilih?.jenis === 'baru' && <Baru p={pilih.data} sibuk={sibuk} onVerifikasi={() => verifikasi(pilih.data.id)} />}
            {pilih?.jenis === 'gagal' && <Gagal g={pilih.data} sibuk={sibuk} onCheckIn={() => checkInLoket(pilih.data.kodeBooking)} />}
            {pilih?.jenis === 'cari' && <DetailCari h={pilih.data} sibuk={sibuk} onCheckIn={() => checkInLoket(pilih.data.kodeBooking)} />}
          </section>
        </div>
      )}
    </>
  );
}

function Tugas({ aktif, onPilih, judul, label, ket }: { aktif: boolean; onPilih: () => void; judul: string; label: React.ReactNode; ket: string }) {
  return (
    <li>
      <button
        type="button"
        aria-current={aktif ? 'true' : undefined}
        onClick={onPilih}
        className={`grid w-full grid-cols-[1fr_auto] gap-x-[10px] gap-y-1 border-b border-[#F0F2F5] px-4 py-[10px] text-left text-[14px] transition-colors ${aktif ? 'bg-navy-wadah' : 'hover:bg-navy-tipis'}`}
      >
        <b className="truncate text-[15px]">{judul}</b>
        {label}
        <span className={`col-span-2 truncate ${aktif ? 'text-tinta-2' : 'text-tinta-3'}`}>{ket}</span>
      </button>
    </li>
  );
}

function Kepala({ judul, ket, label }: { judul: string; ket: React.ReactNode; label: React.ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <div>
        <h2 className="m-0 text-[20px] font-extrabold text-navy-900">{judul}</h2>
        <p className="m-0 text-[14px] text-tinta-2">{ket}</p>
      </div>
      {label}
    </div>
  );
}

const MEDAN: { kunci: keyof Kandidat; label: string }[] = [
  { kunci: 'nama', label: 'Nama' },
  { kunci: 'tglLahir', label: 'Tgl lahir' },
  { kunci: 'tempatLahir', label: 'Tempat lahir' },
  { kunci: 'alamat', label: 'Alamat' },
  { kunci: 'noBpjs', label: 'No. BPJS' },
  { kunci: 'noHp', label: 'No. HP' },
];

function Ganda({ p, sibuk, onPakai }: { p: PasienGanda; sibuk: string | null; onPakai: (rm: string) => void }) {
  const beda = (k: keyof Kandidat) => new Set(p.kandidat.map((x) => x[k] ?? '')).size > 1;
  const tampil = (k: keyof Kandidat, v: string | null) => (k === 'tglLahir' && v ? v.split('-').reverse().join('-') : v || '–');
  return (
    <>
      <Kepala
        judul={`${p.nama} · ${p.kandidat.length} catatan di SIMRS`}
        ket={
          <>
            {p.akunNoHp ? `Akun ${p.akunNoHp} menghubungkan pasien ini lewat NIK. ` : 'NIK cocok dengan lebih dari satu rekam medis. '}
            {p.bookingTerdekat && `Booking ${p.bookingTerdekat.kodeBooking}, ${tanggalPendek(p.bookingTerdekat.tanggal)}.`}
          </>
        }
        label={<span className="st st-wadah">perlu keputusan</span>}
      />
      <div className="grid gap-[18px] md:grid-cols-2">
        {p.kandidat.map((k) => (
          <Karcis key={k.noRm} className="!px-[18px] !pb-5 !pt-4">
            <div className="kop mb-1">RM {k.noRm}</div>
            {MEDAN.map((m) => (
              <Baris key={m.kunci} label={m.label} className="!text-[15px]">
                <span className={`${beda(m.kunci) ? 'beda' : ''} ${m.kunci === 'tglLahir' || m.kunci === 'noBpjs' || m.kunci === 'noHp' ? 'num' : ''}`}>
                  {tampil(m.kunci, k[m.kunci])}
                </span>
              </Baris>
            ))}
          </Karcis>
        ))}
      </div>
      <p className="m-0 text-[14px] text-tinta-2">
        <span className="beda">Disorot</span> = data yang berbeda. Penggabungan rekam medis tetap dilakukan petugas rekam medis di SIMRS; di sini hanya dipilih
        nomor RM untuk kunjungan ini.
      </p>
      <div className="mt-auto flex flex-wrap gap-[10px]">
        {p.kandidat.map((k, i) => (
          <button key={k.noRm} type="button" className={`tombol ${i === 0 ? 'tombol-isi' : 'tombol-tonal'}`} disabled={sibuk !== null} onClick={() => onPakai(k.noRm)}>
            {sibuk === k.noRm ? 'Menyimpan…' : `Pakai RM ${k.noRm}`}
          </button>
        ))}
      </div>
    </>
  );
}

function Baru({ p, sibuk, onVerifikasi }: { p: PasienBaru; sibuk: string | null; onVerifikasi: () => void }) {
  return (
    <>
      <Kepala
        judul={`${p.nama} · pasien baru`}
        ket={`${p.akunNoHp ? `Didaftarkan dari akun ${p.akunNoHp}` : 'Didaftarkan di loket'}. Cocokkan dengan KTP asli sebelum No. RM dibuat.`}
        label={<span className="st st-navy">belum ada No. RM</span>}
      />
      <Karcis className="max-w-[440px] !px-[18px] !pb-5 !pt-4">
        <div className="kop mb-1">Data yang diisi pasien</div>
        <Baris label="Nama" className="!text-[15px]">{p.nama}</Baris>
        <Baris label="NIK" className="!text-[15px]">
          <span className="num">{p.nikSamaran ?? '–'}</span>
        </Baris>
        <Baris label="Tgl lahir" className="!text-[15px]">
          <span className="num">{tglLahir(p.tglLahir)}</span>
        </Baris>
        <Baris label="Tempat lahir" className="!text-[15px]">{p.tempatLahir ?? '–'}</Baris>
        <Baris label="Jenis kelamin" className="!text-[15px]">{p.jenisKelamin === 'P' ? 'Perempuan' : 'Laki-laki'}</Baris>
        <Baris label="Alamat" className="!text-[15px]">
          <span className="whitespace-normal">{p.alamat ?? '–'}</span>
        </Baris>
        {p.bookingTerdekat && (
          <Baris label="Booking" className="!text-[15px]">
            {p.bookingTerdekat.poli ?? 'Layanan'} · {tanggalPendek(p.bookingTerdekat.tanggal)}
          </Baris>
        )}
      </Karcis>
      <div className="mt-auto flex flex-wrap gap-[10px]">
        <button type="button" className="tombol tombol-isi" disabled={sibuk !== null} onClick={onVerifikasi}>
          <Ikon nama="centang" />
          {sibuk === 'baru' ? 'Membuat No. RM…' : 'KTP cocok, buat No. RM'}
        </button>
      </div>
    </>
  );
}

function Gagal({ g, sibuk, onCheckIn }: { g: CheckInGagal; sibuk: string | null; onCheckIn: () => void }) {
  const bisa = g.alasan === 'BELUM_DIBUKA' || g.alasan === 'SESI_BERAKHIR';
  return (
    <>
      <Kepala
        judul={`Check-in gagal · ${g.kodeBooking}`}
        ket={`Kiosk lobi menolak pukul ${jamWib(g.waktu)}.`}
        label={<span className="st st-merah">{LABEL_ALASAN[g.alasan] ?? g.alasan.toLowerCase()}</span>}
      />
      <Pesan jenis="info">
        Pesan di kiosk: <b>{g.pesan}</b>
      </Pesan>
      <p className="m-0 text-[15px] text-tinta-2">
        {bisa
          ? 'Petugas loket boleh meng-check-in pasien ini di luar jendela kiosk bila pasien sudah ada di depan loket.'
          : 'Booking ini tidak bisa di-check-in hari ini. Bantu pasien mengubah jadwal lewat aplikasi atau daftarkan ulang.'}
      </p>
      {bisa && (
        <div className="mt-auto">
          <button type="button" className="tombol tombol-isi" disabled={sibuk !== null} onClick={onCheckIn}>
            {sibuk === 'checkin' ? 'Memproses…' : 'Check-in di loket'}
          </button>
        </div>
      )}
    </>
  );
}

function DetailCari({ h, sibuk, onCheckIn }: { h: HasilCari; sibuk: string | null; onCheckIn: () => void }) {
  return (
    <>
      <Kepala judul={h.nama} ket={`Booking ${h.kodeBooking}`} label={<StatusChip status={h.status} />} />
      <Karcis className="max-w-[440px] !px-[18px] !pb-5 !pt-4">
        <Baris label="Layanan" className="!text-[15px]">{h.poli}</Baris>
        <Baris label="Tanggal" className="!text-[15px]">{tanggalPendek(h.tanggal)}</Baris>
        <Baris label="Nomor antrean" className="!text-[15px]">
          <span className="num">{h.nomorAntrean ?? '–'}</span>
        </Baris>
        <Baris label="No. RM" className="!text-[15px]">
          <span className="num">{h.noRm ?? 'belum ada'}</span>
        </Baris>
      </Karcis>
      {h.status === 'TERJADWAL' && (
        <div className="mt-auto">
          <button type="button" className="tombol tombol-isi" disabled={sibuk !== null} onClick={onCheckIn}>
            {sibuk === 'checkin' ? 'Memproses…' : 'Check-in di loket'}
          </button>
        </div>
      )}
    </>
  );
}
