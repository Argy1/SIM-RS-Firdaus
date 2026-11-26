'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { Ikon, Memuat, Pesan } from '@firdaus/ui';
import { BilahAtas } from '@/components/kerangka';
import { api, pesanGalat } from '@/lib/api';
import { jamWib, tanggalPendek } from '@/lib/format';

type Push = { status: string; dibuatPada: string; dikirimPada: string | null; dibacaPada: string | null };
type PesanWa = {
  id: string;
  tujuan: string;
  nama: string | null;
  templateKode: string | null;
  judul: string;
  isi: string;
  status: string;
  kodeBooking: string | null;
  dibuatPada: string;
  dikirimPada: string | null;
  push: Push | null;
};
type Template = { id: string; kode: string; kanal: 'WA' | 'PUSH'; judul: string; isi: string; label: string | null };

const LABEL_TEMPLATE: Record<string, string> = {
  BOOKING_BERHASIL: 'Booking berhasil',
  BOOKING_PENUNJANG: 'Booking berhasil',
  PENGINGAT_H1: 'Pengingat H-1',
  PENGINGAT_H0: 'Pengingat 2 jam',
  PERSIAPAN_PUASA: 'Persiapan puasa',
  KONFIRMASI_HD: 'Konfirmasi hadir HD',
  HASIL_TERBIT: 'Hasil terbit',
  MENUNGGU_BAYAR: 'Menunggu bayar',
  BATAS_BAYAR: 'Batas bayar',
  BAYAR_KEDALUWARSA: 'Pembayaran kedaluwarsa',
  PEMBAYARAN_BERHASIL: 'Pembayaran berhasil',
  DIPANGGIL: 'Giliran Anda',
  GILIRAN_DEKAT: 'Giliran dekat',
  DOKTER_CUTI: 'Dokter cuti',
  BOOKING_BATAL: 'Booking batal',
  JADWAL_DIUBAH: 'Jadwal diubah',
  OTP: 'Kode OTP',
};

const JENIS: { nilai: string; label: string; kode: string[] | null }[] = [
  { nilai: 'semua', label: 'Semua', kode: null },
  { nilai: 'pengingat', label: 'Pengingat', kode: ['PENGINGAT_H1', 'PENGINGAT_H0', 'PERSIAPAN_PUASA', 'KONFIRMASI_HD'] },
  { nilai: 'antrean', label: 'Antrean', kode: ['BOOKING_BERHASIL', 'BOOKING_PENUNJANG', 'GILIRAN_DEKAT', 'DIPANGGIL'] },
  { nilai: 'jadwal', label: 'Jadwal', kode: ['DOKTER_CUTI', 'BOOKING_BATAL', 'JADWAL_DIUBAH'] },
  { nilai: 'hasil', label: 'Hasil', kode: ['HASIL_TERBIT'] },
  { nilai: 'tagihan', label: 'Tagihan', kode: ['MENUNGGU_BAYAR', 'BATAS_BAYAR', 'BAYAR_KEDALUWARSA', 'PEMBAYARAN_BERHASIL'] },
  { nilai: 'otp', label: 'OTP', kode: ['OTP'] },
];

const formatHp = (n: string) => n.replace(/^62/, '0').replace(/(\d{4})(\d{4})(\d+)/, '$1 $2 $3');
const tanggalWib = (iso: string) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta' }).format(new Date(iso));
const detik = (iso: string) => new Intl.DateTimeFormat('id-ID', { timeZone: 'Asia/Jakarta', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false }).format(new Date(iso)).replace(/:/g, '.');

/** Kotak masuk WhatsApp simulasi: pesan yang "terkirim" ke pasien selama demo, dengan jejak push aplikasinya. */
export default function HalamanWa() {
  const [pesan, setPesan] = useState<PesanWa[] | null>(null);
  const [galat, setGalat] = useState<string | null>(null);
  const [nomor, setNomor] = useState<string | null>(null);
  const [pilihId, setPilihId] = useState<string | null>(null);
  const [jenis, setJenis] = useState('semua');
  const [cari, setCari] = useState('');
  const [template, setTemplate] = useState<Template[] | null>(null);

  const muat = useCallback(async () => {
    try {
      setPesan(await api<PesanWa[]>('/simulasi/wa'));
      setGalat(null);
    } catch (e) {
      setGalat(pesanGalat(e));
    }
  }, []);

  useEffect(() => {
    muat();
    const t = setInterval(muat, 5000);
    return () => clearInterval(t);
  }, [muat]);

  const kodeJenis = JENIS.find((j) => j.nilai === jenis)?.kode ?? null;
  const percakapan = useMemo(() => {
    const peta = new Map<string, PesanWa[]>();
    for (const p of pesan ?? []) peta.set(p.tujuan, [...(peta.get(p.tujuan) ?? []), p]);
    const q = cari.trim().toLowerCase();
    return [...peta.entries()]
      .map(([tujuan, isi]) => {
        const sesuai = kodeJenis ? isi.filter((p) => p.templateKode && kodeJenis.includes(p.templateKode)) : isi;
        return { tujuan, isi, nama: isi.find((p) => p.nama)?.nama ?? null, sesuai };
      })
      .filter((c) => c.sesuai.length && (!q || c.tujuan.includes(q.replace(/\D/g, '') || '~') || c.nama?.toLowerCase().includes(q)));
  }, [pesan, kodeJenis, cari]);

  const aktif = percakapan.find((p) => p.tujuan === nomor) ?? percakapan[0] ?? null;
  const urut = aktif ? [...aktif.isi].reverse() : [];
  const terpilih = urut.find((p) => p.id === pilihId) ?? urut[urut.length - 1] ?? null;

  return (
    <>
      <BilahAtas judul="WA demo">
        <span className="text-[15px] text-tinta-2">Pesan WhatsApp yang dikirim sistem selama demo. Tidak ada pesan yang benar-benar keluar.</span>
      </BilahAtas>
      {galat && <Pesan>{galat}</Pesan>}
      {!pesan && !galat && <Memuat teks="Memuat kotak masuk…" />}
      {pesan && !pesan.length && (
        <div className="panel px-6 py-10 text-center text-tinta-2">Belum ada pesan. Buat booking di web pasien atau kirim pengingat, lalu pesannya muncul di sini.</div>
      )}

      {pesan && pesan.length > 0 && (
        <div className="panel grid min-h-0 flex-1 overflow-hidden lg:flex-none lg:h-[calc(100dvh-110px)] lg:grid-rows-[minmax(0,1fr)] lg:grid-cols-[300px_minmax(0,1fr)] xl:grid-cols-[300px_minmax(0,1fr)_300px]">
          <nav className="flex min-h-0 flex-col border-garis lg:border-r" aria-label="Daftar nomor tujuan">
            <div className="flex flex-col gap-2 border-b border-garis p-[14px]">
              <label className="flex h-10 items-center gap-2 rounded-full bg-layar px-3 text-[14px] text-tinta-3">
                <Ikon nama="cari" className="h-4 w-4" />
                <input
                  value={cari}
                  onChange={(e) => setCari(e.target.value)}
                  placeholder="Cari nomor atau nama"
                  className="min-w-0 flex-1 bg-transparent text-tinta outline-none placeholder:text-tinta-3"
                  aria-label="Cari nomor atau nama"
                />
              </label>
              <div className="flex flex-wrap gap-[6px]" role="group" aria-label="Saring jenis pesan">
                {JENIS.map((j) => (
                  <button key={j.nilai} type="button" aria-pressed={jenis === j.nilai} className={`chip !h-8 !text-[13px] ${jenis === j.nilai ? 'chip-pilih' : ''}`} onClick={() => setJenis(j.nilai)}>
                    {j.label}
                  </button>
                ))}
              </div>
            </div>
            <ul className="m-0 min-h-0 flex-1 list-none overflow-y-auto p-0">
              {percakapan.map((c) => {
                const pilih = c.tujuan === aktif?.tujuan;
                const terbaru = c.sesuai[0];
                return (
                  <li key={c.tujuan}>
                    <button
                      type="button"
                      onClick={() => {
                        setNomor(c.tujuan);
                        setPilihId(null);
                      }}
                      aria-current={pilih ? 'true' : undefined}
                      className={`grid w-full grid-cols-[1fr_auto] gap-x-3 border-b border-[#F0F2F5] px-4 py-[10px] text-left transition-colors ${pilih ? 'bg-navy-wadah' : 'hover:bg-navy-tipis'}`}
                    >
                      <b className="num truncate text-[15px]">{c.nama ?? formatHp(c.tujuan)}</b>
                      <span className="num text-[13px] font-bold text-tinta-3">
                        {tanggalWib(terbaru.dibuatPada) === tanggalWib(new Date().toISOString()) ? jamWib(terbaru.dibuatPada) : tanggalPendek(tanggalWib(terbaru.dibuatPada))}
                      </span>
                      <span className="col-span-2 truncate text-[13px] text-tinta-2">
                        {c.nama ? `${formatHp(c.tujuan)} · ` : ''}
                        {LABEL_TEMPLATE[terbaru.templateKode ?? ''] ?? terbaru.judul}
                      </span>
                    </button>
                  </li>
                );
              })}
              {!percakapan.length && <li className="px-4 py-6 text-[14px] text-tinta-3">Tidak ada percakapan yang cocok.</li>}
            </ul>
          </nav>

          {aktif && (
            <section className="wa-obrolan flex min-h-[420px] flex-col" aria-label={`Percakapan dengan ${aktif.nama ?? formatHp(aktif.tujuan)}`}>
              <div className="flex items-center gap-3 bg-navy-900 px-[18px] py-3 text-white">
                <span className="grid h-9 w-9 place-items-center rounded-full bg-navy-wadah text-[14px] font-extrabold text-navy-900">{(aktif.nama ?? '#').charAt(0)}</span>
                <div className="min-w-0">
                  <b className="num block truncate text-[15px]">
                    {aktif.nama ? `${aktif.nama} · ` : ''}
                    {formatHp(aktif.tujuan)}
                  </b>
                  <small className="text-[12px] font-semibold text-rail-teks">
                    {aktif.isi.length} pesan dari Firdaus Hospital · tidak ada yang benar-benar terkirim
                  </small>
                </div>
              </div>
              <div className="flex min-h-0 flex-1 flex-col-reverse overflow-y-auto px-[18px] py-[14px]">
                <ol className="m-0 flex list-none flex-col gap-[10px] p-0">
                  {urut.map((p, i) => {
                    const tgl = tanggalWib(p.dibuatPada);
                    const hariBaru = i === 0 || tanggalWib(urut[i - 1].dibuatPada) !== tgl;
                    return (
                      <li key={p.id} className="flex flex-col gap-[10px]">
                        {hariBaru && <span className="self-center rounded-[8px] bg-white px-[10px] py-[3px] text-[12px] font-extrabold text-tinta-3">{tanggalPendek(tgl)}</span>}
                        <button type="button" onClick={() => setPilihId(p.id)} className={`gelembung ${terpilih?.id === p.id ? 'pilih' : ''}`} aria-pressed={terpilih?.id === p.id}>
                          <span className="jn">{LABEL_TEMPLATE[p.templateKode ?? ''] ?? p.judul}</span>
                          <span className="block whitespace-pre-line">{p.isi.replace(/\*/g, '')}</span>
                          <span className="wk">
                            {jamWib(p.dibuatPada)}
                            {p.status === 'GAGAL' ? <span className="font-extrabold text-merah">gagal</span> : <Ikon nama="centangDua" />}
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ol>
              </div>
            </section>
          )}

          {terpilih && (
            <aside className="hidden min-h-0 flex-col gap-[14px] overflow-y-auto border-l border-garis bg-white p-4 text-[13px] xl:flex" aria-label="Rincian pesan terpilih">
              <div className="text-[12px] font-extrabold text-tinta-3">Pesan terpilih</div>
              <div>
                <div className="baris !text-[13px]">
                  <span>Template</span>
                  <i />
                  <b className="!text-[12.5px]">{terpilih.templateKode ?? '–'}</b>
                </div>
                <div className="baris !text-[13px]">
                  <span>Booking</span>
                  <i />
                  <b className="num">{terpilih.kodeBooking ?? '–'}</b>
                </div>
                <div className="baris !text-[13px]">
                  <span>Dibuat</span>
                  <i />
                  <b className="num">{detik(terpilih.dibuatPada)}</b>
                </div>
                <div className="baris !text-[13px]">
                  <span>WhatsApp</span>
                  <i />
                  <b className={terpilih.status === 'GAGAL' ? 'text-merah' : ''}>{terpilih.status === 'GAGAL' ? 'gagal' : 'terkirim (simulasi)'}</b>
                </div>
              </div>
              <div className="text-[12px] font-extrabold text-tinta-3">Jejak push aplikasi</div>
              {terpilih.push ? (
                <ul className="log-push">
                  <li>
                    <b>{detik(terpilih.push.dibuatPada)}</b> dibuat, ke aplikasi Android pasien
                  </li>
                  {terpilih.push.dikirimPada && (
                    <li>
                      <b>{detik(terpilih.push.dikirimPada)}</b> dikirim lewat saluran aplikasi
                    </li>
                  )}
                  {terpilih.push.dibacaPada ? (
                    <li>
                      <b>{detik(terpilih.push.dibacaPada)}</b> dibuka pasien di aplikasi
                    </li>
                  ) : (
                    <li className="!text-tinta-3">Belum dibuka di aplikasi</li>
                  )}
                </ul>
              ) : (
                <p className="m-0 text-tinta-3">Tidak ada push: penerima belum memasang aplikasi atau pesan ini khusus WA (mis. OTP).</p>
              )}
              <button type="button" className="tombol tombol-garis !min-h-9 self-start !px-[14px] !text-[13px]" onClick={async () => setTemplate(template ? null : await api<Template[]>('/pengingat/template'))}>
                {template ? 'Tutup template' : 'Lihat semua template'}
              </button>
              {template && (
                <ul className="m-0 flex list-none flex-col gap-2 p-0">
                  {template
                    .filter((t) => t.kanal === 'WA')
                    .map((t) => (
                      <li key={t.id} className={`rounded-[10px] px-3 py-2 ${t.kode === terpilih.templateKode ? 'bg-navy-wadah' : 'bg-layar'}`}>
                        <b className="block text-[13px] text-navy-900">{LABEL_TEMPLATE[t.kode] ?? t.judul}</b>
                        <span className="text-[12.5px] leading-[1.5] text-tinta-2">{t.isi}</span>
                      </li>
                    ))}
                </ul>
              )}
            </aside>
          )}
        </div>
      )}
    </>
  );
}
