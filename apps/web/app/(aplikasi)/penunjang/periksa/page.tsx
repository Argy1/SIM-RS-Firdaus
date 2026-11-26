'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { api, GalatApi, unggah } from '@/lib/api';
import type { Booking, DaftarSlot, Katalog, LayananPenunjang, OrderDokter, Pasien } from '@/lib/tipe';
import { jam, rupiah, tanggalPendek } from '@/lib/format';
import { Halaman } from '@/components/kerangka';
import { Ikon } from '@/components/ikon';
import { Baris, Field, Karcis, Memuat, Pesan, Sobek } from '@/components/ui';
import { Bagian, GridJam, PilihPasien, PilihTanggal } from '@/components/penunjang';

type Pengantar = { jenis: 'tanpa' } | { jenis: 'order'; order: OrderDokter } | { jenis: 'foto'; id: string; namaFile: string } | null;
type SyaratGinjal = { terpenuhi: boolean; hariBerlaku: number; hasil: null | { nomor: string; terbit: string; nilai: { nama: string; hasil: string; satuan?: string; tanda?: string | null }[] } };

function AlurPeriksa() {
  const jenis = useSearchParams().get('unit') === 'radiologi' ? 'RADIOLOGI' : 'LAB';
  const router = useRouter();
  const berkasRef = useRef<HTMLInputElement>(null);
  const [katalog, setKatalog] = useState<Katalog | null>(null);
  const [pasien, setPasien] = useState<Pasien[]>([]);
  const [order, setOrder] = useState<OrderDokter[]>([]);
  const [pasienId, setPasienId] = useState<string | null>(null);
  const [pengantar, setPengantar] = useState<Pengantar>(jenis === 'LAB' ? { jenis: 'tanpa' } : null);
  const [dokterPengirim, setDokterPengirim] = useState('');
  const [unitKode, setUnitKode] = useState<string | null>(jenis === 'LAB' ? 'LAB' : null);
  const [dipilih, setDipilih] = useState<string[]>([]);
  const [slot, setSlot] = useState<DaftarSlot | null>(null);
  const [tanggal, setTanggal] = useState<string | null>(null);
  const [slotId, setSlotId] = useState<string | null>(null);
  const [ginjal, setGinjal] = useState<SyaratGinjal | null>(null);
  const [galat, setGalat] = useState<string | null>(null);
  const [sibuk, setSibuk] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([api<Katalog>('/penunjang/katalog', { publik: true }), api<Pasien[]>('/akun/pasien'), api<OrderDokter[]>('/penunjang/order')])
      .then(([k, p, o]) => {
        setKatalog(k);
        setPasien(p);
        setOrder(o.filter((x) => x.unit.jenis === jenis));
        setPasienId(p.find((x) => x.hubungan === 'DIRI_SENDIRI')?.id ?? p[0]?.id ?? null);
      })
      .catch((e) => setGalat(e.message));
  }, [jenis]);

  // Slot unit terpilih (14 hari).
  useEffect(() => {
    setSlot(null);
    setTanggal(null);
    setSlotId(null);
    if (!unitKode) return;
    api<DaftarSlot>(`/penunjang/${unitKode}/slot`, { publik: true })
      .then((s) => {
        setSlot(s);
        setTanggal(s.slot.find((x) => x.bisaDipesan)?.tanggal ?? null);
      })
      .catch((e) => setGalat(e.message));
  }, [unitKode]);

  const unitJenis = useMemo(() => katalog?.unit.filter((u) => u.jenis === jenis) ?? [], [katalog, jenis]);
  const semuaLayanan = useMemo(() => new Map(unitJenis.flatMap((u) => u.layanan.map((l) => [l.kode, { ...l, unit: u.kode }] as const))), [unitJenis]);
  const orderPasien = order.filter((o) => o.pasien.id === pasienId);
  const pilihanLayanan = dipilih.map((k) => semuaLayanan.get(k)!).filter(Boolean);
  const butuhGinjal = pilihanLayanan.some((l) => l.syaratGinjal);

  useEffect(() => {
    setGinjal(null);
    if (!butuhGinjal || !pasienId) return;
    api<SyaratGinjal>(`/penunjang/syarat-ginjal/${pasienId}`).then(setGinjal).catch(() => {});
  }, [butuhGinjal, pasienId]);

  // Ganti pasien → pengantar & pilihan dimulai ulang.
  function gantiPasien(p: Pasien) {
    setPasienId(p.id);
    setPengantar(jenis === 'LAB' ? { jenis: 'tanpa' } : null);
    setDipilih([]);
    if (jenis === 'RADIOLOGI') setUnitKode(null);
  }

  function pakaiOrder(o: OrderDokter) {
    setPengantar({ jenis: 'order', order: o });
    setDipilih([o.layanan.kode]);
    setUnitKode(o.unit.kode);
  }

  async function unggahFoto(berkas: File) {
    if (!pasienId) return;
    setSibuk('foto');
    setGalat(null);
    try {
      const form = new FormData();
      form.append('pasienId', pasienId);
      form.append('berkas', berkas);
      const d = await unggah<{ id: string; namaFile: string }>('/penunjang/pengantar', form);
      setPengantar({ jenis: 'foto', id: d.id, namaFile: d.namaFile });
      setDipilih([]);
    } catch (e) {
      setGalat(e instanceof GalatApi ? e.message : 'Foto gagal diunggah.');
    } finally {
      setSibuk(null);
    }
  }

  function pilih(l: LayananPenunjang & { unit: string }) {
    if (pengantar?.jenis === 'order') return;
    if (jenis === 'RADIOLOGI') {
      setDipilih([l.kode]);
      setUnitKode(l.unit);
    } else {
      setDipilih((d) => (d.includes(l.kode) ? d.filter((x) => x !== l.kode) : [...d, l.kode]));
    }
  }

  const slotHari = slot?.slot.filter((s) => s.tanggal === tanggal) ?? [];
  const tanpaJam = slot?.unit.tanpaSlotJam ?? jenis === 'LAB';
  const slotPilih = tanpaJam ? slotHari.find((s) => s.bisaDipesan) : slotHari.find((s) => s.id === slotId);
  const total = pilihanLayanan.reduce((a, l) => a + l.harga, 0);
  const puasa = Math.max(0, ...pilihanLayanan.map((l) => l.puasaJam ?? 0));
  const persiapan = puasa ? `Puasa ${puasa} jam sebelum pemeriksaan, boleh minum air putih.` : pilihanLayanan.map((l) => l.persiapan).find(Boolean);
  const pengantarSiap = jenis === 'LAB' ? pengantar !== null : pengantar?.jenis === 'order' || pengantar?.jenis === 'foto';
  const ginjalOk = !butuhGinjal || ginjal?.terpenuhi;
  const siap = Boolean(pasienId && pengantarSiap && pilihanLayanan.length && slotPilih && ginjalOk);

  async function daftar() {
    if (!siap || !slotPilih || !pasienId) return;
    setSibuk('daftar');
    setGalat(null);
    try {
      const b = await api<Booking>('/booking/penunjang', {
        body: {
          pasienId,
          unit: unitKode,
          slotId: slotPilih.id,
          layanan: dipilih,
          orderId: pengantar?.jenis === 'order' ? pengantar.order.id : undefined,
          dokumenPengantarId: pengantar?.jenis === 'foto' ? pengantar.id : undefined,
          dokterPengirim: pengantar?.jenis === 'foto' && dokterPengirim.trim() ? dokterPengirim.trim() : undefined,
        },
      });
      router.push(`/karcis/${b.kodeBooking}?baru=1`);
    } catch (e) {
      setGalat(e instanceof GalatApi ? e.message : 'Pendaftaran gagal.');
      setSibuk(null);
    }
  }

  const judul = jenis === 'LAB' ? 'Laboratorium' : 'Radiologi & CT Scan';
  if (!katalog) {
    return (
      <Halaman judul={judul} kembali="/">
        {galat ? <Pesan>{galat}</Pesan> : <Memuat />}
      </Halaman>
    );
  }

  // Daftar pemeriksaan yang boleh dipilih.
  const bolehTanpaPengantar = (l: LayananPenunjang) => jenis === 'LAB' && !l.butuhPengantar;
  const tampilLayanan = (u: (typeof unitJenis)[number]) =>
    u.layanan.filter((l) => (pengantar?.jenis === 'tanpa' ? bolehTanpaPengantar(l) : true)).filter((l) => l.harga > 0);

  return (
    <Halaman judul={judul} kembali="/" lebar="lebar">
      <div className="grid gap-8 pt-2 md:grid-cols-[1fr_380px] md:gap-12">
        <div className="flex flex-col gap-8">
          <p className="text-[16px] text-tinta-2">
            {jenis === 'LAB'
              ? 'Lab tidak memakai jam: pilih tanggal, lalu datang selama lab buka 07.00–21.00. Pemeriksaan puasa sebaiknya pagi.'
              : 'Radiologi wajib dengan surat pengantar dokter. Order dari dokter Firdaus muncul otomatis; pengantar dari luar cukup difoto.'}
          </p>

          <Bagian nomor={1} judul="Untuk siapa?">
            <PilihPasien pasien={pasien} nilai={pasienId} onPilih={gantiPasien} />
          </Bagian>

          <Bagian nomor={2} judul="Surat pengantar" ket={jenis === 'LAB' ? 'Sebagian pemeriksaan boleh tanpa pengantar dokter.' : undefined}>
            {jenis === 'LAB' && (
              <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Pengantar">
                <button type="button" role="radio" aria-checked={pengantar?.jenis === 'tanpa'} className={`chip !h-10 ${pengantar?.jenis === 'tanpa' ? 'chip-pilih' : ''}`} onClick={() => { setPengantar({ jenis: 'tanpa' }); setDipilih([]); }}>
                  Tanpa pengantar
                </button>
                <button type="button" role="radio" aria-checked={pengantar !== null && pengantar.jenis !== 'tanpa'} className={`chip !h-10 ${pengantar && pengantar.jenis !== 'tanpa' ? 'chip-pilih' : ''}`} onClick={() => { setPengantar(null); setDipilih([]); }}>
                  Dengan pengantar
                </button>
              </div>
            )}
            {pengantar?.jenis !== 'tanpa' && (
              <div className="flex flex-col gap-3">
                {orderPasien.map((o) => {
                  const aktif = pengantar?.jenis === 'order' && pengantar.order.id === o.id;
                  return (
                    <button key={o.id} type="button" onClick={() => pakaiOrder(o)} aria-pressed={aktif} className="text-left">
                      <Karcis className={`!px-5 !pb-5 !pt-4 ${aktif ? '!bg-navy-wadah' : ''}`}>
                        <div className="kop">Order dokter · {tanggalPendek(o.tanggal)}</div>
                        <div className="mt-1 text-[17px] font-extrabold">{o.layanan.nama}</div>
                        <div className="text-[14px] text-tinta-2">
                          {o.dokter}
                          {o.catatanKlinis ? ` · ${o.catatanKlinis}` : ''}
                        </div>
                      </Karcis>
                    </button>
                  );
                })}
                {pengantar?.jenis === 'foto' ? (
                  <div className="rounded-[16px] bg-white p-4 shadow-[0_1px_2px_rgba(15,31,61,.06)]">
                    <Baris label="Foto pengantar">
                      <span className="max-w-[18ch] truncate">{pengantar.namaFile}</span>
                    </Baris>
                    <div className="mt-4">
                      <Field label="Dokter pengirim (opsional)" bantu="Tulis seperti di surat. Petugas memeriksa foto sebelum hari pemeriksaan.">
                        <input className="kotak" value={dokterPengirim} onChange={(e) => setDokterPengirim(e.target.value)} maxLength={80} placeholder="mis. dr. Arif M." />
                      </Field>
                    </div>
                  </div>
                ) : (
                  <button type="button" className="tombol tombol-garis" disabled={sibuk === 'foto' || !pasienId} onClick={() => berkasRef.current?.click()}>
                    <Ikon nama="scan" />
                    {sibuk === 'foto' ? 'Mengunggah…' : 'Foto pengantar dari luar'}
                  </button>
                )}
                <input
                  ref={berkasRef}
                  type="file"
                  accept="image/*,application/pdf"
                  capture="environment"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) unggahFoto(f);
                    e.target.value = '';
                  }}
                />
                {!orderPasien.length && pengantar?.jenis !== 'foto' && <p className="text-[14px] text-tinta-3">Belum ada order {jenis === 'LAB' ? 'lab' : 'radiologi'} dari dokter Firdaus untuk pasien ini.</p>}
              </div>
            )}
          </Bagian>

          <Bagian nomor={3} judul={jenis === 'LAB' ? 'Pilih pemeriksaan' : 'Pilih pemeriksaan'} ket={pengantar?.jenis === 'order' ? 'Sesuai order dokter.' : jenis === 'RADIOLOGI' ? 'Satu pemeriksaan per pendaftaran.' : undefined}>
            {pengantar === null ? (
              <p className="text-[15px] text-tinta-3">Pilih pengantar terlebih dahulu.</p>
            ) : (
              <div className="flex flex-col gap-4">
                {unitJenis.map((u) => {
                  const isi = pengantar.jenis === 'order' ? u.layanan.filter((l) => dipilih.includes(l.kode)) : tampilLayanan(u);
                  if (!isi.length) return null;
                  return (
                    <div key={u.kode}>
                      {jenis === 'RADIOLOGI' && (
                        <div className="label mb-2">
                          {u.nama.replace('Radiologi · ', '')} · {u.durasiSlotMenit} menit per pasien
                        </div>
                      )}
                      <ul className="daftar m-0 list-none p-0">
                        {isi.map((l) => {
                          const aktif = dipilih.includes(l.kode);
                          return (
                            <li key={l.kode}>
                              <button type="button" className={`butir !grid-cols-[24px_1fr_auto] ${aktif ? '!bg-navy-wadah' : ''}`} aria-pressed={aktif} onClick={() => pilih({ ...l, unit: u.kode })}>
                                <span className={`grid h-6 w-6 place-items-center ${jenis === 'RADIOLOGI' ? 'rounded-full' : 'rounded-[6px]'} ${aktif ? 'bg-navy text-white' : 'shadow-[inset_0_0_0_2px_#7D8AA0]'}`} aria-hidden="true">
                                  {aktif && <Ikon nama="centang" className="h-4 w-4" />}
                                </span>
                                <span>
                                  <b>{l.nama}</b>
                                  <small>
                                    {l.puasaJam ? `Puasa ${l.puasaJam} jam` : 'Tanpa puasa'}
                                    {l.estimasiHasil ? ` · hasil ${l.estimasiHasil}` : ''}
                                    {l.syaratGinjal ? ' · perlu hasil fungsi ginjal' : ''}
                                  </small>
                                </span>
                                <b className="num text-[15px]">{rupiah(l.harga)}</b>
                              </button>
                            </li>
                          );
                        })}
                      </ul>
                    </div>
                  );
                })}
                {jenis === 'LAB' && pengantar.jenis === 'tanpa' && <p className="text-[13px] text-tinta-3">HbA1c serta fungsi hati &amp; ginjal hanya dengan pengantar dokter. Harga lab di prototipe ini masih contoh.</p>}
                {butuhGinjal && ginjal && (
                  ginjal.terpenuhi && ginjal.hasil ? (
                    <Karcis className="!px-5 !pb-5 !pt-4">
                      <div className="kop">Syarat CT dengan kontras</div>
                      <div className="mt-1 text-[16px] font-extrabold">Fungsi ginjal {ginjal.hariBerlaku} hari terakhir</div>
                      <Sobek className="-mx-5 my-3" />
                      {ginjal.hasil.nilai.map((n) => (
                        <Baris key={n.nama} label={n.nama}>
                          <span className="num">
                            {n.hasil} {n.satuan} · {n.tanda ? n.tanda.toLowerCase() : 'normal'}
                          </span>
                        </Baris>
                      ))}
                      <Baris label="Dari hasil">
                        <span className="num">
                          {ginjal.hasil.nomor} · {tanggalPendek(ginjal.hasil.terbit)}
                        </span>
                      </Baris>
                    </Karcis>
                  ) : (
                    <Pesan>
                      <b>Perlu hasil ureum &amp; kreatinin.</b> CT dengan kontras memerlukan hasil fungsi ginjal dalam {ginjal.hariBerlaku} hari terakhir.{' '}
                      <Link href="/penunjang/periksa?unit=lab" className="font-bold text-navy underline decoration-navy-wadah decoration-2 underline-offset-4">
                        Daftar cek fungsi ginjal
                      </Link>
                    </Pesan>
                  )
                )}
              </div>
            )}
          </Bagian>

          <Bagian nomor={4} judul={tanpaJam ? 'Pilih tanggal datang' : 'Pilih tanggal & jam'} ket={tanpaJam ? 'Datang kapan saja selama lab buka; antre di loket lab.' : undefined}>
            {!unitKode ? (
              <p className="text-[15px] text-tinta-3">Pilih pemeriksaan terlebih dahulu.</p>
            ) : !slot ? (
              <Memuat />
            ) : (
              <>
                <PilihTanggal slot={slot.slot} nilai={tanggal} onPilih={(t) => { setTanggal(t); setSlotId(null); }} />
                {!tanpaJam && tanggal && <GridJam slot={slotHari} nilai={slotId} onPilih={(s) => setSlotId(s.id)} />}
              </>
            )}
          </Bagian>
        </div>

        <aside className="md:sticky md:top-8 md:self-start">
          <Karcis className="!px-6 !pb-7 !pt-6">
            <div className="kop text-center">Karcis sementara</div>
            <div className="label mt-3 text-center">{slot?.unit.nama ?? judul}</div>
            <Sobek className="-mx-6 my-4" />
            <Baris label="Pasien">{pasien.find((p) => p.id === pasienId)?.nama ?? '-'}</Baris>
            <Baris label="Pengantar">
              {pengantar?.jenis === 'order' ? pengantar.order.dokter.replace(/,.*$/, '') : pengantar?.jenis === 'foto' ? 'Foto surat' : pengantar?.jenis === 'tanpa' ? 'Tanpa pengantar' : '-'}
            </Baris>
            {pilihanLayanan.map((l) => (
              <Baris key={l.kode} label={l.nama}>
                <span className="num">{rupiah(l.harga)}</span>
              </Baris>
            ))}
            <Baris label="Tanggal">{slotPilih ? tanggalPendek(slotPilih.tanggal) : '-'}</Baris>
            <Baris label={tanpaJam ? 'Datang' : 'Jam'}>
              <span className="num">{slotPilih ? (tanpaJam ? `${jam(slotPilih.jamMulai)}–${jam(slotPilih.jamSelesai)}` : jam(slotPilih.jamMulai)) : '-'}</span>
            </Baris>
            <Sobek className="-mx-6 my-4" />
            <Baris label="Perkiraan biaya">
              <span className="num">{total ? rupiah(total) : '-'}</span>
            </Baris>
            {persiapan && <p className="mt-3 text-[14px] text-tinta-2">{persiapan}</p>}
          </Karcis>
          <div className="mt-5 flex flex-col gap-3">
            {galat && <Pesan>{galat}</Pesan>}
            <button className="tombol tombol-isi !min-h-14 !text-[17px]" disabled={!siap || sibuk === 'daftar'} onClick={daftar}>
              {sibuk === 'daftar' ? 'Mendaftarkan…' : 'Daftar sekarang'}
            </button>
            <p className="text-[13px] text-tinta-3">Bayar di kasir saat datang. BPJS hanya dengan order dokter Firdaus.</p>
          </div>
        </aside>
      </div>
    </Halaman>
  );
}

export default function HalamanPeriksa() {
  return (
    <Suspense>
      <AlurPeriksa />
    </Suspense>
  );
}
