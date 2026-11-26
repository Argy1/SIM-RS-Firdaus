/**
 * P21 / P22 · Laboratorium (?unit=lab) dan Radiologi & CT (?unit=radiologi):
 * pasien → pengantar (order dokter / foto / tanpa) → pemeriksaan → tanggal (& jam).
 */
import * as ImagePicker from 'expo-image-picker';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';
import { Field } from '@/components/field';
import { Ikon } from '@/components/ikon';
import { Layar } from '@/components/kerangka';
import { Bagian, GridJam, PilihPasien, PilihTanggal } from '@/components/penunjang';
import { Baris, Chip, Daftar, Galat, Karcis, Kop, Label, Memuat, Pesan, Sobek, Teks, Tombol } from '@/components/ui';
import { api, pesanGalat, unggah } from '@/lib/api';
import { jam, rupiah, tanggalPendek } from '@/lib/format';
import { useWarna } from '@/lib/tema';
import type { Booking, DaftarSlot, Katalog, LayananPenunjang, OrderDokter, Pasien } from '@/lib/tipe';

type Pengantar = { jenis: 'tanpa' } | { jenis: 'order'; order: OrderDokter } | { jenis: 'foto'; id: string; namaFile: string } | null;
type SyaratGinjal = { terpenuhi: boolean; hariBerlaku: number; hasil: null | { nomor: string; terbit: string; nilai: { nama: string; hasil: string; satuan?: string; tanda?: string | null }[] } };

export default function Periksa() {
  const w = useWarna();
  const { unit } = useLocalSearchParams<{ unit?: string }>();
  const jenis = unit === 'radiologi' ? 'RADIOLOGI' : 'LAB';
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
      .catch((e) => setGalat(pesanGalat(e)));
  }, [jenis]);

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
      .catch((e) => setGalat(pesanGalat(e)));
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

  async function fotoPengantar(kamera: boolean) {
    if (!pasienId) return;
    const izin = kamera ? await ImagePicker.requestCameraPermissionsAsync() : await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!izin.granted) {
      setGalat('Izin kamera/galeri ditolak. Aktifkan di pengaturan HP untuk memotret surat pengantar.');
      return;
    }
    const r = kamera ? await ImagePicker.launchCameraAsync({ quality: 0.7, mediaTypes: ['images'] }) : await ImagePicker.launchImageLibraryAsync({ quality: 0.7, mediaTypes: ['images'] });
    if (r.canceled || !r.assets[0]) return;
    const a = r.assets[0];
    setSibuk('foto');
    setGalat(null);
    try {
      const d = await unggah<{ id: string; namaFile: string }>(
        '/penunjang/pengantar',
        { uri: a.uri, name: a.fileName ?? `pengantar-${Date.now()}.jpg`, type: a.mimeType ?? 'image/jpeg' },
        { pasienId },
      );
      setPengantar({ jenis: 'foto', id: d.id, namaFile: d.namaFile });
      setDipilih([]);
    } catch (e) {
      setGalat(pesanGalat(e, 'Foto gagal diunggah.'));
    } finally {
      setSibuk(null);
    }
  }

  function pilih(l: LayananPenunjang & { unit: string }) {
    if (pengantar?.jenis === 'order') return;
    if (jenis === 'RADIOLOGI') {
      setDipilih([l.kode]);
      setUnitKode(l.unit);
    } else setDipilih((d) => (d.includes(l.kode) ? d.filter((x) => x !== l.kode) : [...d, l.kode]));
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
      router.dismissAll();
      router.push({ pathname: '/karcis/[kode]', params: { kode: b.kodeBooking, baru: '1' } });
    } catch (e) {
      setGalat(pesanGalat(e, 'Pendaftaran gagal.'));
      setSibuk(null);
    }
  }

  const judul = jenis === 'LAB' ? 'Laboratorium' : 'Radiologi & CT';
  if (!katalog) return <Layar judul={judul}>{galat ? <Galat pesan={galat} /> : <Memuat />}</Layar>;

  const bolehTanpaPengantar = (l: LayananPenunjang) => jenis === 'LAB' && !l.butuhPengantar;
  const tampilLayanan = (u: (typeof unitJenis)[number]) => u.layanan.filter((l) => (pengantar?.jenis === 'tanpa' ? bolehTanpaPengantar(l) : true)).filter((l) => l.harga > 0);

  return (
    <Layar
      judul={judul}
      bawah={
        <>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}>
            <Teks s={14} c="tinta2">
              {pilihanLayanan.length ? `${pilihanLayanan.length} pemeriksaan${slotPilih ? ` · ${tanggalPendek(slotPilih.tanggal)}${tanpaJam ? '' : ` ${jam(slotPilih.jamMulai)}`}` : ''}` : 'Belum ada pemeriksaan'}
            </Teks>
            <Teks w={800} s={16} num>
              {total ? rupiah(total) : ''}
            </Teks>
          </View>
          <Tombol besar sibuk={sibuk === 'daftar'} nonaktif={!siap} onPress={daftar}>
            {sibuk === 'daftar' ? 'Mendaftarkan…' : 'Daftar sekarang'}
          </Tombol>
        </>
      }
    >
      <Teks s={15} c="tinta2">
        {jenis === 'LAB'
          ? 'Lab tidak memakai jam: pilih tanggal, lalu datang selama lab buka 07.00–21.00. Pemeriksaan puasa sebaiknya pagi.'
          : 'Radiologi wajib dengan surat pengantar dokter. Order dari dokter Firdaus muncul otomatis; pengantar dari luar cukup difoto.'}
      </Teks>

      <Bagian nomor={1} judul="Untuk siapa?">
        <PilihPasien pasien={pasien} nilai={pasienId} onPilih={gantiPasien} />
      </Bagian>

      <Bagian nomor={2} judul="Surat pengantar" ket={jenis === 'LAB' ? 'Sebagian pemeriksaan boleh tanpa pengantar dokter.' : undefined}>
        {jenis === 'LAB' && (
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Chip pilih={pengantar?.jenis === 'tanpa'} onPress={() => { setPengantar({ jenis: 'tanpa' }); setDipilih([]); }}>
              Tanpa pengantar
            </Chip>
            <Chip pilih={pengantar !== null && pengantar.jenis !== 'tanpa'} onPress={() => { setPengantar(null); setDipilih([]); }}>
              Dengan pengantar
            </Chip>
          </View>
        )}
        {pengantar?.jenis !== 'tanpa' && (
          <View style={{ gap: 10 }}>
            {orderPasien.map((o) => {
              const aktif = pengantar?.jenis === 'order' && pengantar.order.id === o.id;
              return (
                <Pressable key={o.id} onPress={() => pakaiOrder(o)} accessibilityRole="radio" accessibilityState={{ checked: aktif }}>
                  <Karcis warnaKertas={aktif ? w.wadah : undefined} style={{ paddingBottom: 20 }}>
                    <Kop>Order dokter · {tanggalPendek(o.tanggal)}</Kop>
                    <Teks w={800} s={17} style={{ marginTop: 4 }}>
                      {o.layanan.nama}
                    </Teks>
                    <Teks s={14} c="tinta2">
                      {o.dokter}
                      {o.catatanKlinis ? ` · ${o.catatanKlinis}` : ''}
                    </Teks>
                  </Karcis>
                </Pressable>
              );
            })}
            {pengantar?.jenis === 'foto' ? (
              <Daftar style={{ padding: 14, gap: 12 }}>
                <Baris label="Foto pengantar" nilai={pengantar.namaFile.length > 22 ? `${pengantar.namaFile.slice(0, 20)}…` : pengantar.namaFile} />
                <Field label="Dokter pengirim (opsional)" value={dokterPengirim} onChangeText={setDokterPengirim} maxLength={80} placeholder="mis. dr. Arif M." bantu="Tulis seperti di surat. Petugas memeriksa foto sebelum hari pemeriksaan." />
              </Daftar>
            ) : (
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <Tombol jenis="garis" ikon="kamera" sibuk={sibuk === 'foto'} nonaktif={!pasienId} onPress={() => fotoPengantar(true)} style={{ flex: 1 }}>
                  Potret
                </Tombol>
                <Tombol jenis="garis" ikon="unggah" nonaktif={!pasienId || sibuk === 'foto'} onPress={() => fotoPengantar(false)} style={{ flex: 1 }}>
                  Dari galeri
                </Tombol>
              </View>
            )}
            {!orderPasien.length && pengantar?.jenis !== 'foto' && (
              <Teks s={14} c="tinta3">
                Belum ada order {jenis === 'LAB' ? 'lab' : 'radiologi'} dari dokter Firdaus untuk pasien ini.
              </Teks>
            )}
          </View>
        )}
      </Bagian>

      <Bagian nomor={3} judul="Pilih pemeriksaan" ket={pengantar?.jenis === 'order' ? 'Sesuai order dokter.' : jenis === 'RADIOLOGI' ? 'Satu pemeriksaan per pendaftaran.' : undefined}>
        {pengantar === null ? (
          <Teks s={15} c="tinta3">
            Pilih pengantar terlebih dahulu.
          </Teks>
        ) : (
          <View style={{ gap: 12 }}>
            {unitJenis.map((u) => {
              const isi = pengantar.jenis === 'order' ? u.layanan.filter((l) => dipilih.includes(l.kode)) : tampilLayanan(u);
              if (!isi.length) return null;
              return (
                <View key={u.kode} style={{ gap: 8 }}>
                  {jenis === 'RADIOLOGI' && <Label>{`${u.nama.replace('Radiologi · ', '')} · ${u.durasiSlotMenit} menit per pasien`}</Label>}
                  <Daftar>
                    {isi.map((l, i) => {
                      const aktif = dipilih.includes(l.kode);
                      return (
                        <Pressable
                          key={l.kode}
                          onPress={() => pilih({ ...l, unit: u.kode })}
                          accessibilityRole={jenis === 'RADIOLOGI' ? 'radio' : 'checkbox'}
                          accessibilityState={{ checked: aktif }}
                          android_ripple={{ color: w.tipis }}
                          style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingVertical: 12, minHeight: 60, backgroundColor: aktif ? w.wadah : 'transparent', borderBottomWidth: i === isi.length - 1 ? 0 : 0.5, borderColor: w.garis }}
                        >
                          <View style={{ width: 24, height: 24, borderRadius: jenis === 'RADIOLOGI' ? 12 : 6, backgroundColor: aktif ? w.primer : 'transparent', borderWidth: aktif ? 0 : 2, borderColor: w.outline, alignItems: 'center', justifyContent: 'center' }}>
                            {aktif && <Ikon nama="centang" ukuran={16} warna={w.onPrimer} tebal={2.6} />}
                          </View>
                          <View style={{ flex: 1 }}>
                            <Teks w={700} s={15}>
                              {l.nama}
                            </Teks>
                            <Teks s={13} c="tinta3">
                              {l.puasaJam ? `Puasa ${l.puasaJam} jam` : 'Tanpa puasa'}
                              {l.estimasiHasil ? ` · hasil ${l.estimasiHasil}` : ''}
                              {l.syaratGinjal ? ' · perlu hasil fungsi ginjal' : ''}
                            </Teks>
                          </View>
                          <Teks w={800} s={15} num>
                            {rupiah(l.harga)}
                          </Teks>
                        </Pressable>
                      );
                    })}
                  </Daftar>
                </View>
              );
            })}
            {jenis === 'LAB' && pengantar.jenis === 'tanpa' && (
              <Teks s={13} c="tinta3">
                HbA1c serta fungsi hati & ginjal hanya dengan pengantar dokter. Harga lab di prototipe ini masih contoh.
              </Teks>
            )}
            {butuhGinjal &&
              ginjal &&
              (ginjal.terpenuhi && ginjal.hasil ? (
                <Karcis>
                  <Kop>Syarat CT dengan kontras</Kop>
                  <Teks w={800} s={16} style={{ marginTop: 4 }}>
                    Fungsi ginjal {ginjal.hariBerlaku} hari terakhir
                  </Teks>
                  <Sobek />
                  {ginjal.hasil.nilai.map((n) => (
                    <Baris key={n.nama} label={n.nama} nilai={`${n.hasil} ${n.satuan ?? ''} · ${n.tanda ? n.tanda.toLowerCase() : 'normal'}`} num />
                  ))}
                  <Baris label="Dari hasil" nilai={`${ginjal.hasil.nomor} · ${tanggalPendek(ginjal.hasil.terbit)}`} num />
                </Karcis>
              ) : (
                <Pesan nada="peringatan">
                  <View style={{ gap: 6 }}>
                    <Teks s={14} c="tinta2">
                      <Teks w={800} s={14}>Perlu hasil ureum & kreatinin.</Teks> CT dengan kontras memerlukan hasil fungsi ginjal dalam {ginjal.hariBerlaku} hari terakhir.
                    </Teks>
                    <Teks w={800} s={14} c="primer" onPress={() => router.push('/penunjang/periksa?unit=lab')}>
                      Daftar cek fungsi ginjal
                    </Teks>
                  </View>
                </Pesan>
              ))}
          </View>
        )}
      </Bagian>

      <Bagian nomor={4} judul={tanpaJam ? 'Pilih tanggal datang' : 'Pilih tanggal & jam'} ket={tanpaJam ? 'Datang kapan saja selama lab buka; antre di loket lab.' : undefined}>
        {!unitKode ? (
          <Teks s={15} c="tinta3">
            Pilih pemeriksaan terlebih dahulu.
          </Teks>
        ) : !slot ? (
          <Memuat />
        ) : (
          <>
            <PilihTanggal slot={slot.slot} nilai={tanggal} onPilih={(t) => { setTanggal(t); setSlotId(null); }} />
            {!tanpaJam && tanggal && <GridJam slot={slotHari} nilai={slotId} onPilih={(s) => setSlotId(s.id)} />}
          </>
        )}
      </Bagian>

      {persiapan && pilihanLayanan.length > 0 && <Pesan ikon="jam">{persiapan}</Pesan>}
      {galat && <Pesan nada="galat">{galat}</Pesan>}
      <Teks s={13} c="tinta3">
        Bayar di kasir saat datang. BPJS hanya dengan order dokter Firdaus.
      </Teks>
    </Layar>
  );
}
