'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { api, DASAR, GalatApi } from '@/lib/api';
import type { HasilDetail } from '@/lib/tipe';
import { jamWib, tanggalPendek } from '@/lib/format';
import { Halaman } from '@/components/kerangka';
import { Ikon } from '@/components/ikon';
import { Baris, Karcis, Memuat, Pesan, Sobek } from '@/components/ui';

export default function HalamanDetailHasil() {
  const { id } = useParams<{ id: string }>();
  const [h, setH] = useState<HasilDetail | null>(null);
  const [galat, setGalat] = useState<string | null>(null);
  const [membuka, setMembuka] = useState(false);

  useEffect(() => {
    api<HasilDetail>(`/hasil/${id}`)
      .then(setH)
      .catch((e) => setGalat(e.message));
  }, [id]);

  async function bukaPdf() {
    // Buka tab lebih dulu agar tidak diblokir browser, lalu arahkan ke tautan bertanda tangan.
    const tab = window.open('', '_blank');
    setMembuka(true);
    try {
      const t = await api<{ url: string }>(`/hasil/${id}/tautan`);
      if (tab) tab.location.href = DASAR + t.url;
      else window.location.href = DASAR + t.url;
    } catch (e) {
      tab?.close();
      setGalat(e instanceof GalatApi ? e.message : 'PDF tidak bisa dibuka.');
    } finally {
      setMembuka(false);
    }
  }

  if (!h) {
    return (
      <Halaman judul="Hasil" kembali="/hasil">
        {galat ? <Pesan>{galat}</Pesan> : <Memuat />}
      </Halaman>
    );
  }

  const luar = h.nilai.filter((n) => n.tanda);
  return (
    <Halaman judul={h.judul} kembali="/hasil" lebar="lebar" latar="meja" judulWeb={false}>
      <div className="mx-auto grid max-w-[960px] gap-8 pt-2 md:grid-cols-[420px_1fr] md:gap-12 md:pt-12">
        <Karcis className="!px-6 !pb-8 !pt-6">
          <div className="kop">Struk hasil · {h.nomor}</div>
          <div className="mt-2 text-[22px] font-extrabold leading-tight tracking-[-.01em]">{h.judul}</div>
          <div className="mt-1 text-[14px] text-tinta-2">
            {h.pasien.nama} · diperiksa {tanggalPendek(h.tanggalPemeriksaan)}
          </div>
          {h.divalidasiOleh && h.divalidasiPada && (
            <div className="text-[14px] text-tinta-2">
              Divalidasi {h.divalidasiOleh} · <span className="num">{tanggalPendek(h.divalidasiPada.slice(0, 10))} {jamWib(h.divalidasiPada)}</span>
            </div>
          )}
          {h.nilai.length > 0 && (
            <>
              <Sobek className="-mx-6 mb-2 mt-5" />
              <dl className="m-0">
                {h.nilai.map((n) => (
                  <div key={n.nama} className="py-1">
                    <Baris label={n.nama}>
                      <span className={`num ${n.tanda ? 'luar' : ''}`}>
                        {n.hasil} {n.satuan}
                      </span>
                    </Baris>
                    <div className="flex justify-end gap-2 text-[13px] text-tinta-3">
                      {n.tanda && <span className="tanda">{n.tanda === 'TINGGI' ? 'tinggi' : 'rendah'}</span>}
                      {n.rujukan && <span className="num">normal {n.rujukan}</span>}
                    </div>
                  </div>
                ))}
              </dl>
            </>
          )}
          {h.kesan && (
            <>
              <Sobek className="-mx-6 mb-3 mt-5" />
              <div className="label mb-1">Kesan</div>
              <p className="text-[16px] leading-relaxed">{h.kesan}</p>
            </>
          )}
          {h.catatanDokter && (
            <>
              <Sobek className="-mx-6 mb-3 mt-5" />
              <p className="text-[15px] text-tinta-2">
                <b className="text-tinta">Catatan dokter:</b> {h.catatanDokter}
              </p>
            </>
          )}
        </Karcis>

        <section className="flex flex-col gap-4 md:pt-4">
          <h1 className="hidden text-[32px] font-extrabold leading-tight tracking-[-.02em] text-navy-900 md:block">Hasil {h.unit?.replace('Radiologi · ', 'radiologi ') ?? ''}</h1>
          {luar.length > 0 ? (
            <Pesan jenis="info">
              {luar.length} nilai di luar rentang normal. Bicarakan hasil ini dengan dokter Anda; angka saja belum tentu berarti sakit.
            </Pesan>
          ) : h.nilai.length > 0 ? (
            <Pesan jenis="info">Semua nilai dalam rentang normal.</Pesan>
          ) : null}
          {galat && <Pesan>{galat}</Pesan>}
          <button className="tombol tombol-isi" onClick={bukaPdf} disabled={membuka}>
            <Ikon nama="dok" />
            {membuka ? 'Membuka…' : 'Buka PDF lengkap'}
          </button>
          <Link href={`/karcis/${h.kodeBooking}`} className="tombol tombol-teks">
            Lihat karcis &amp; jejak hasil
          </Link>
          {luar.length > 0 && (
            <Link href="/daftar" className="tombol tombol-garis">
              <Ikon nama="steto" />
              Daftar kontrol ke poli
            </Link>
          )}
          <p className="text-[13px] text-tinta-3">PDF dibuka lewat tautan khusus yang berlaku 10 menit.</p>
        </section>
      </div>
    </Halaman>
  );
}
