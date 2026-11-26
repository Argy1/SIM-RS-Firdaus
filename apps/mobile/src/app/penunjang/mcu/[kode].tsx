/** P20 · Detail paket MCU: isi paket, persiapan, pasien, tanggal, lalu bayar. */
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { View } from 'react-native';
import { Layar } from '@/components/kerangka';
import { Bagian, PilihPasien, PilihTanggal } from '@/components/penunjang';
import { Baris, Daftar, Galat, Karcis, Kop, Label, Memuat, Pesan, Pips, Sobek, Teks, Tombol } from '@/components/ui';
import { api, pesanGalat } from '@/lib/api';
import { jam, rupiah, tanggalPanjang } from '@/lib/format';
import { useMuat } from '@/lib/muat';
import type { Booking, DaftarSlot, Katalog, Pasien } from '@/lib/tipe';

export default function DetailMcu() {
  const { kode } = useLocalSearchParams<{ kode: string }>();
  const m = useMuat(() => Promise.all([api<Katalog>('/penunjang/katalog', { publik: true }), api<Pasien[]>('/akun/pasien'), api<DaftarSlot>('/penunjang/MCU/slot', { publik: true })]), []);
  const [k, pasien, slot] = m.data ?? [null, [], null];
  const paket = k?.paketMcu.find((p) => p.kode === kode);
  const [pasienId, setPasienId] = useState<string | null>(null);
  const [tanggal, setTanggal] = useState<string | null>(null);
  const [sibuk, setSibuk] = useState(false);
  const [galat, setGalat] = useState<string | null>(null);

  useEffect(() => {
    if (pasien.length && !pasienId) setPasienId(pasien.find((x) => x.hubungan === 'DIRI_SENDIRI')?.id ?? pasien[0].id);
  }, [pasien, pasienId]);

  const slotTanggal = useMemo(() => slot?.slot.find((s) => s.tanggal === tanggal && s.bisaDipesan) ?? null, [slot, tanggal]);

  async function daftar() {
    if (!paket || !pasienId || !slotTanggal) return;
    setSibuk(true);
    setGalat(null);
    try {
      const b = await api<Booking>('/booking/penunjang', { body: { pasienId, unit: 'MCU', slotId: slotTanggal.id, paketMcu: paket.kode } });
      router.dismissAll();
      router.push(`/bayar/${b.kodeBooking}`);
    } catch (e) {
      setGalat(pesanGalat(e, 'Pendaftaran gagal.'));
      setSibuk(false);
    }
  }

  if (!paket) return <Layar judul="Paket MCU">{m.galat ? <Galat pesan={m.galat} ulang={m.segarkan} /> : m.data ? <Pesan>Paket tidak ditemukan.</Pesan> : <Memuat />}</Layar>;
  const kuota = slotTanggal?.kapasitas ?? 0;

  return (
    <Layar
      judul={paket.nama}
      bawah={
        <Tombol besar sibuk={sibuk} nonaktif={!pasienId || !slotTanggal} onPress={daftar}>
          {sibuk ? 'Menyiapkan tagihan…' : `Lanjut bayar ${rupiah(paket.harga)}`}
        </Tombol>
      }
    >
      <Karcis style={{ paddingHorizontal: 20 }}>
        <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' }}>
          <Kop>Paket MCU</Kop>
          <Teks w={800} s={20} num>
            {rupiah(paket.harga)}
          </Teks>
        </View>
        <Teks w={800} s={24} style={{ marginTop: 6, letterSpacing: -0.3 }}>
          {paket.nama}
        </Teks>
        {paket.deskripsi && (
          <Teks s={14} c="tinta2">
            {paket.deskripsi}
          </Teks>
        )}
        <Sobek tepi={20} />
        <Label style={{ marginBottom: 6 }}>Isi paket · {paket.item.length}</Label>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
          {paket.item.map((i) => (
            <Teks key={i} s={15} c="tinta2" style={{ width: '50%', paddingVertical: 2, paddingRight: 8 }}>
              {i}
            </Teks>
          ))}
        </View>
        {paket.persiapan && (
          <>
            <Sobek tepi={20} />
            <Label style={{ marginBottom: 4 }}>Persiapan</Label>
            <Teks s={15} c="tinta2">
              {paket.persiapan}
            </Teks>
          </>
        )}
      </Karcis>

      <Bagian nomor={1} judul="Untuk siapa?">
        <PilihPasien pasien={pasien} nilai={pasienId} onPilih={(p) => setPasienId(p.id)} />
      </Bagian>
      <Bagian nomor={2} judul="Pilih tanggal" ket="Kuota harian. Tanggal yang penuh tetap terlihat, hanya tidak bisa dipilih.">
        {slot ? <PilihTanggal slot={slot.slot} nilai={tanggal} onPilih={setTanggal} /> : <Memuat />}
        {slotTanggal && (
          <Daftar style={{ paddingHorizontal: 16, paddingVertical: 10 }}>
            <Baris
              label={`Kuota ${tanggalPanjang(slotTanggal.tanggal).split(',')[0]}`}
              nilai={
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <Pips sisa={slotTanggal.sisa} total={Math.max(kuota, 1)} />
                  <Teks w={700} s={14} num>
                    Sisa {slotTanggal.sisa} dari {kuota}
                  </Teks>
                </View>
              }
            />
            <Baris label="Datang" nilai={`${jam(slotTanggal.jamMulai)} · puasa 10 jam`} num />
          </Daftar>
        )}
      </Bagian>
      {galat && <Pesan nada="galat">{galat}</Pesan>}
      <Teks s={13} c="tinta3">
        Instruksi puasa dikirim lewat notifikasi dan WhatsApp sehari sebelumnya.
      </Teks>
    </Layar>
  );
}
