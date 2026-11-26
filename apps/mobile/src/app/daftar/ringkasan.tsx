/** P13 · Ringkasan booking: karcis sementara, keluhan, aturan datang, lalu daftar. */
import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { Field } from '@/components/field';
import { Layar } from '@/components/kerangka';
import { PenandaLangkah } from '@/components/langkah';
import { Baris, Karcis, Kop, Label, Pesan, Sobek, Teks, Tombol } from '@/components/ui';
import { api, GalatApi } from '@/lib/api';
import { aturDraf, kosongkanDraf, useDraf } from '@/lib/draf';
import { jam } from '@/lib/format';
import type { Booking } from '@/lib/tipe';

export default function Ringkasan() {
  const d = useDraf();
  const [sibuk, setSibuk] = useState(false);
  const [galat, setGalat] = useState<string | null>(null);

  async function kirim() {
    if (!d.pasien || !d.sesi || !d.penjamin) return;
    setSibuk(true);
    setGalat(null);
    try {
      const b = await api<Booking>('/booking/poli', {
        body: {
          pasienId: d.pasien.id,
          sesiId: d.sesi.sesiId,
          penjamin: d.penjamin.kode,
          noRujukan: d.rujukan?.noRujukan,
          noPolis: d.noPolis || undefined,
          keluhan: d.keluhan || undefined,
        },
      });
      kosongkanDraf();
      router.dismissAll();
      router.push({ pathname: '/karcis/[kode]', params: { kode: b.kodeBooking, baru: '1' } });
    } catch (e) {
      const g = e instanceof GalatApi ? e : new GalatApi(0, 'GALAT', 'Pendaftaran gagal. Coba lagi.');
      if (['KUOTA_PENUH', 'SESI_TIDAK_TERSEDIA', 'TANGGAL_KONTROL'].includes(g.kode)) {
        aturDraf({ sesi: undefined });
        router.back();
      }
      setGalat(g.message);
      setSibuk(false);
    }
  }

  if (!d.sesi || !d.pasien) {
    return (
      <Layar judul="Periksa pendaftaran">
        <Pesan>Pilihan pendaftaran belum lengkap. Mulai lagi dari pilih pasien.</Pesan>
        <Tombol onPress={() => router.replace('/daftar/pasien')}>Mulai lagi</Tombol>
      </Layar>
    );
  }

  return (
    <Layar
      judul="Periksa pendaftaran"
      bawah={
        <Tombol besar sibuk={sibuk} onPress={kirim}>
          {sibuk ? 'Mencetak karcis…' : 'Daftar sekarang'}
        </Tombol>
      }
    >
      <PenandaLangkah ke="ringkasan" />
      <Karcis style={{ paddingHorizontal: 20 }}>
        <Kop style={{ textAlign: 'center' }}>Karcis sementara</Kop>
        <Label style={{ textAlign: 'center', marginTop: 12 }}>Nomor antrean</Label>
        <Teks w={800} s={42} num c="tinta3" style={{ textAlign: 'center', marginTop: 4 }}>
          {d.sesi.kodeAntrean}-···
        </Teks>
        <Teks s={13} c="tinta3" style={{ textAlign: 'center' }}>
          Nomor keluar setelah dikonfirmasi
        </Teks>
        <Sobek tepi={20} />
        <Baris label="Pasien" nilai={d.pasien.nama} />
        <Baris label="Poli" nilai={d.poli?.nama ?? '-'} />
        <Baris label="Bayar" nilai={d.penjamin?.jenis === 'BPJS' ? `BPJS${d.rujukan ? ` · …${d.rujukan.noRujukan.slice(-4)}` : ''}` : (d.penjamin?.nama ?? '-')} />
        <Baris label="Dokter" nilai={d.sesi.dokter.nama} />
        <Baris label="Jadwal" nilai={`${d.sesi.hari.slice(0, 3)} ${d.sesi.tanggal.slice(8)}/${d.sesi.tanggal.slice(5, 7)} · ${jam(d.sesi.jamMulai)}`} num />
      </Karcis>
      <Field label="Keluhan (boleh dikosongkan)" value={d.keluhan ?? ''} onChangeText={(v) => aturDraf({ keluhan: v })} multiline numberOfLines={3} maxLength={500} bantu="Membantu dokter menyiapkan pemeriksaan" />
      <Pesan>
        <View style={{ gap: 4 }}>
          <Teks s={14} c="tinta2">• Check-in di kiosk lobi mulai 60 menit sebelum perkiraan jam dilayani.</Teks>
          {d.penjamin?.jenis === 'BPJS' && <Teks s={14} c="tinta2">• Bawa kartu BPJS/KTP asli dan surat rujukan bila ada.</Teks>}
          {d.pasien.statusVerifikasi !== 'TERVERIFIKASI' && <Teks s={14} c="tinta2">• Pasien baru: bawa KTP/KK asli untuk verifikasi di loket.</Teks>}
          <Teks s={14} c="tinta2">• Batal paling lambat 2 jam sebelum jadwal lewat menu Karcis.</Teks>
        </View>
      </Pesan>
      {galat && <Pesan nada="galat">{galat}</Pesan>}
    </Layar>
  );
}
