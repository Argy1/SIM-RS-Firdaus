/** P14 · Pembayaran (MCU): pilih metode, tagihan QRIS/VA, hitung mundur 30 menit. */
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { RadioButton } from 'react-native-paper';
import { Layar } from '@/components/kerangka';
import { KodeQr } from '@/components/karcis';
import { Baris, Galat, Karcis, Kop, Memuat, Pesan, Teks, Tombol } from '@/components/ui';
import { api, pesanGalat } from '@/lib/api';
import { jamWib, rupiah } from '@/lib/format';
import { useMuat } from '@/lib/muat';
import { LABEL_METODE } from '@/lib/penunjang';
import { useSnackbar } from '@/lib/penyedia';
import { FONT, useWarna } from '@/lib/tema';
import type { Booking } from '@/lib/tipe';
import { muatSelisih, sekarangServer } from '@/lib/waktu';

export default function Bayar() {
  const w = useWarna();
  const { kode } = useLocalSearchParams<{ kode: string }>();
  const snackbar = useSnackbar();
  const m = useMuat(() => api<Booking>(`/booking/${kode}`), [kode]);
  const b = m.data;
  const bayar = b?.pembayaran;
  const [metode, setMetode] = useState('QRIS');
  const [sibuk, setSibuk] = useState(false);
  const [galat, setGalat] = useState<string | null>(null);
  const [sisa, setSisa] = useState<number | null>(null);

  useEffect(() => {
    if (!bayar) return;
    let aktif = true;
    const hitung = () => aktif && setSisa(Math.max(0, Math.floor((new Date(bayar.kedaluwarsaPada).getTime() - sekarangServer().getTime()) / 1000)));
    muatSelisih().then(hitung);
    const t = setInterval(hitung, 1000);
    return () => {
      aktif = false;
      clearInterval(t);
    };
  }, [bayar]);

  async function jalankan(jalur: string, body: unknown) {
    setSibuk(true);
    setGalat(null);
    try {
      const x = await api<Booking>(jalur, { body });
      m.setData(x);
      if (x.pembayaran?.status === 'BERHASIL') {
        snackbar({ pesan: 'Pembayaran diterima. Jadwal Anda terkunci.' });
        router.replace({ pathname: '/karcis/[kode]', params: { kode: x.kodeBooking, baru: '1' } });
      }
    } catch (e) {
      setGalat(pesanGalat(e, 'Gagal memproses pembayaran.'));
    } finally {
      setSibuk(false);
    }
  }

  if (!b || !bayar) return <Layar judul="Pembayaran">{m.galat ? <Galat pesan={m.galat} ulang={m.segarkan} /> : <Memuat />}</Layar>;

  const menit = sisa === null ? '--' : String(Math.floor(sisa / 60)).padStart(2, '0');
  const detik = sisa === null ? '--' : String(sisa % 60).padStart(2, '0');
  const lunas = bayar.status === 'BERHASIL';
  const habis = sisa === 0 || bayar.status === 'KEDALUWARSA';

  return (
    <Layar
      judul="Pembayaran"
      bawah={
        lunas ? (
          <Tombol onPress={() => router.replace(`/karcis/${b.kodeBooking}`)}>Lihat karcis</Tombol>
        ) : bayar.kodeBayar ? (
          <Tombol jenis="tonal" sibuk={sibuk} nonaktif={habis} onPress={() => jalankan(`/booking/${b.kodeBooking}/bayar/simulasi-lunas`, {})}>
            {sibuk ? 'Memeriksa pembayaran…' : 'Saya sudah membayar'}
          </Tombol>
        ) : (
          <Tombol sibuk={sibuk} nonaktif={habis} onPress={() => jalankan(`/booking/${b.kodeBooking}/bayar`, { metode })}>
            {sibuk ? 'Membuat tagihan…' : `Bayar dengan ${LABEL_METODE[metode]}`}
          </Tombol>
        )
      }
    >
      <Karcis style={{ paddingHorizontal: 20 }}>
        <Kop style={{ textAlign: 'center' }}>Bayar {b.penunjang?.nama ?? b.kodeBooking}</Kop>
        <Teks w={800} s={36} num style={{ textAlign: 'center', marginTop: 10, letterSpacing: -0.6 }}>
          {rupiah(bayar.jumlah)}
        </Teks>
        <Teks s={14} c="tinta2" style={{ textAlign: 'center' }} accessibilityRole="text">
          {lunas ? (
            'Lunas'
          ) : (
            <>
              Bayar sebelum <Teks w={800} s={14} num>{jamWib(bayar.kedaluwarsaPada)}</Teks> · sisa{' '}
              <Teks w={800} s={14} num c={habis ? 'merah' : 'tinta'}>
                {menit}:{detik}
              </Teks>
            </>
          )}
        </Teks>
        {bayar.kodeBayar ? (
          bayar.metode === 'QRIS' ? (
            <View style={{ alignItems: 'center', gap: 8, marginTop: 16 }}>
              <KodeQr isi={bayar.kodeBayar} ukuran={190} />
              <Teks s={13} c="tinta3">
                QRIS simulasi · semua aplikasi bank & dompet digital
              </Teks>
            </View>
          ) : (
            <View style={{ marginTop: 14 }}>
              <Baris label={LABEL_METODE[bayar.metode ?? ''] ?? 'Nomor VA'} nilai={bayar.kodeBayar.replace(/(\d{4})(?=\d)/g, '$1 ')} num />
            </View>
          )
        ) : (
          <View style={{ marginTop: 16 }}>
            <Teks w={700} s={14} c="tinta2" style={{ marginBottom: 4 }}>
              Metode pembayaran
            </Teks>
            <RadioButton.Group onValueChange={setMetode} value={metode}>
              {Object.entries(LABEL_METODE).map(([k, v]) => (
                <RadioButton.Item key={k} label={v} value={k} color={w.primer} uncheckedColor={w.outline} position="leading" labelStyle={{ fontFamily: FONT[500], fontSize: 16, color: w.tinta, textAlign: 'left' }} style={{ paddingHorizontal: 0, minHeight: 48 }} />
              ))}
            </RadioButton.Group>
          </View>
        )}
      </Karcis>
      {galat && <Pesan nada="galat">{galat}</Pesan>}
      {habis && !lunas && <Pesan nada="peringatan">Batas waktu pembayaran habis dan kuota sudah dilepas. Silakan daftar ulang.</Pesan>}
      <Teks s={13} c="tinta3">
        Mode demo: pembayaran disimulasikan. Tanpa pembayaran dalam 30 menit, kuota dilepas untuk pasien lain.
      </Teks>
    </Layar>
  );
}
