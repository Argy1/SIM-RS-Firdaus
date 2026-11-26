'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import type { Akun, Booking, Pasien } from '@/lib/tipe';
import { hariIniWib, salam } from '@/lib/format';
import { useJamServer } from '@/lib/waktu';
import { Halaman } from '@/components/kerangka';
import { Ikon, type NamaIkon } from '@/components/ikon';
import { KarcisRingkas } from '@/components/karcis-ringkas';
import { Memuat, Pesan } from '@/components/ui';

const LAYANAN: { href: string; ikon: NamaIkon; judul: string; ket: string }[] = [
  { href: '/daftar', ikon: 'steto', judul: 'Poli spesialis', ket: '18 poli · Poli Eksekutif · Sunday Clinic' },
  { href: '/penunjang/periksa?unit=lab', ikon: 'lab', judul: 'Laboratorium', ket: 'Tanpa jam · buka 07.00–21.00 setiap hari' },
  { href: '/penunjang/periksa?unit=radiologi', ikon: 'scan', judul: 'Radiologi & CT Scan', ket: 'Dengan surat pengantar · pilih jam' },
  { href: '/penunjang/mcu', ikon: 'mcu', judul: 'Medical Check Up', ket: '6 paket · mulai Rp200.000 · bayar online' },
  { href: '/penunjang/hd', ikon: 'tetes', judul: 'Hemodialisa', ket: 'Jadwal rutin & konfirmasi hadir' },
  { href: '/penunjang/rehab', ikon: 'aktivitas', judul: 'Rehabilitasi medik', ket: 'Kartu sesi terapi' },
];

export default function Beranda() {
  const kini = useJamServer(60_000);
  const [akun, setAkun] = useState<Akun | null>(null);
  const [booking, setBooking] = useState<Booking[] | null>(null);
  const [jumlahPasien, setJumlahPasien] = useState<number | null>(null);
  const [belumDibaca, setBelumDibaca] = useState(0);
  const [galat, setGalat] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([
      api<Akun>('/akun/saya'),
      api<Booking[]>('/booking?status=aktif'),
      api<Pasien[]>('/akun/pasien'),
      api<{ belumDibaca: number }>('/notifikasi'),
    ])
      .then(([a, b, p, n]) => {
        setAkun(a);
        setBooking(b);
        setJumlahPasien(p.length);
        setBelumDibaca(n.belumDibaca);
      })
      .catch((e) => setGalat(e.message));
  }, []);

  const hariIni = hariIniWib();
  const utama = booking?.find((b) => b.tanggal === hariIni) ?? booking?.[0];
  const lainnya = booking?.filter((b) => b !== utama) ?? [];

  const lonceng = (
    <Link href="/notifikasi" className="relative grid h-12 w-12 place-items-center rounded-full text-tinta-2 hover:bg-navy-tipis md:hidden" aria-label={`Notifikasi${belumDibaca ? `, ${belumDibaca} belum dibaca` : ''}`}>
      <Ikon nama="lonceng" />
      {belumDibaca > 0 && <i className="absolute right-3 top-3 h-2 w-2 rounded-full bg-merah" />}
    </Link>
  );

  return (
    <Halaman judul="Firdaus Care" aksi={lonceng} navBawah lebar="lebar" judulWeb={false}>
      {galat && <Pesan>{galat}</Pesan>}
      {!booking ? (
        <Memuat />
      ) : (
        <div className="grid gap-8 pt-2 md:grid-cols-[400px_1fr] md:gap-12 md:pt-12">
          <section className="flex flex-col gap-5">
            <p className="text-[16px] text-tinta-2 md:text-[18px]">
              {salam(kini ?? undefined)}, <b className="text-navy-900">{akun?.nama ?? 'Pasien'}</b>
            </p>
            {akun?.diblokirSampai && (
              <Pesan>Pendaftaran online Anda sedang dibatasi karena beberapa kali tidak hadir. Silakan daftar langsung di loket.</Pesan>
            )}
            {utama ? (
              <KarcisRingkas b={utama} />
            ) : (
              <div className="rounded-[16px] bg-white p-6 shadow-[0_1px_2px_rgba(15,31,61,.06)]">
                <p className="text-[20px] font-bold text-navy-900">Belum ada karcis</p>
                <p className="mt-1 text-[16px] text-tinta-2">Daftar berobat dari rumah, lalu datang sesuai perkiraan jam dilayani.</p>
                <Link href="/daftar" className="tombol tombol-isi mt-5 w-full">
                  Daftar berobat
                </Link>
              </div>
            )}
            {jumlahPasien === 0 && (
              <Pesan jenis="info">
                Data pasien belum ada.{' '}
                <Link href="/hubungkan?awal=1" className="font-bold text-navy underline decoration-navy-wadah decoration-2 underline-offset-4">
                  Tambahkan data pasien
                </Link>
              </Pesan>
            )}
            {lainnya.length > 0 && (
              <Link href="/karcis" className="flex items-center justify-between rounded-[16px] bg-white px-4 py-3 text-[15px] font-bold text-navy shadow-[0_1px_2px_rgba(15,31,61,.06)] hover:bg-navy-tipis">
                {lainnya.length} karcis lain yang aktif
                <Ikon nama="kanan" className="h-5 w-5" />
              </Link>
            )}
          </section>

          <section className="flex flex-col gap-4">
            <div className="flex items-end justify-between">
              <h2 className="text-[20px] font-bold tracking-[-.01em] text-navy-900">Daftar berobat</h2>
              <Link href="/daftar" className="tombol tombol-isi hidden md:inline-flex">
                <Ikon nama="tambah" />
                Daftar ke poli
              </Link>
            </div>
            <div className="daftar">
              {LAYANAN.map((l) => (
                <Link key={l.judul} href={l.href} className="butir">
                  <span className="ik">
                    <Ikon nama={l.ikon} />
                  </span>
                  <span>
                    <b>{l.judul}</b>
                    <small>{l.ket}</small>
                  </span>
                  <Ikon nama="kanan" />
                </Link>
              ))}
            </div>
            <h2 className="mt-4 text-[20px] font-bold tracking-[-.01em] text-navy-900">Darurat &amp; informasi</h2>
            <div className="daftar">
              <a href="tel:0881024810345" className="butir">
                <span className="ik !bg-[#FBE7E5] !text-merah">
                  <Ikon nama="telp" />
                </span>
                <span>
                  <b>IGD 24 jam</b>
                  <small className="num">Telepon SPGDT 0881-0248-10345</small>
                </span>
                <Ikon nama="kanan" />
              </a>
              <Link href="/segera?layanan=rawat-inap" className="butir">
                <span className="ik">
                  <Ikon nama="kasur" />
                </span>
                <span>
                  <b>Rawat inap</b>
                  <small>Ketersediaan kamar VIP sampai kelas 3</small>
                </span>
                <Ikon nama="kanan" />
              </Link>
            </div>
          </section>
        </div>
      )}
    </Halaman>
  );
}
