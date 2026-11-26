/** P4 · Hubungkan pasien yang pernah berobat (NIK / No. RM / No. BPJS + tanggal lahir). */
import { LABEL_HUBUNGAN, type Hubungan } from '@firdaus/shared';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { Field } from '@/components/field';
import { FieldTanggal, PilihChip, tglKeIso } from '@/components/formulir';
import { Layar } from '@/components/kerangka';
import { Daftar, Pesan, Teks, Tombol } from '@/components/ui';
import { api, GalatApi } from '@/lib/api';
import { useSnackbar } from '@/lib/penyedia';

type Metode = 'NIK' | 'NO_RM' | 'NO_BPJS';
const METODE: [Metode, string][] = [
  ['NIK', 'NIK'],
  ['NO_RM', 'No. rekam medis'],
  ['NO_BPJS', 'No. BPJS'],
];
const BANTU: Record<Metode, string> = { NIK: '16 angka di KTP/KK', NO_RM: 'Tertulis di kartu berobat Firdaus', NO_BPJS: '13 angka di kartu JKN' };

export default function Hubungkan() {
  const { awal, kembali } = useLocalSearchParams<{ awal?: string; kembali?: string }>();
  const snackbar = useSnackbar();
  const [metode, setMetode] = useState<Metode>('NIK');
  const [nomor, setNomor] = useState('');
  const [tgl, setTgl] = useState('');
  const [hubungan, setHubungan] = useState<Hubungan>(awal ? 'DIRI_SENDIRI' : 'ANAK');
  const [galat, setGalat] = useState<{ pesan: string; saran?: string } | null>(null);
  const [sibuk, setSibuk] = useState(false);
  const iso = tglKeIso(tgl);

  async function kirim() {
    if (!iso) return;
    setGalat(null);
    setSibuk(true);
    try {
      const r = await api<{ nama: string; pesan: string }>('/akun/pasien/hubungkan', { body: { metode, nomor: nomor.replace(/\s/g, ''), tglLahir: iso, hubungan } });
      snackbar({ pesan: `${r.nama} terhubung. ${r.pesan}` });
      if (!awal && router.canGoBack()) router.back();
      else router.replace('/');
    } catch (e) {
      setGalat(e instanceof GalatApi ? { pesan: e.message, saran: e.detail?.saran as string | undefined } : { pesan: 'Gagal menyimpan. Coba lagi.' });
      setSibuk(false);
    }
  }

  return (
    <Layar
      judul={awal ? 'Data pasien' : 'Tambah anggota keluarga'}
      kembali={!awal}
      bawah={
        <>
          <Tombol onPress={kirim} sibuk={sibuk} nonaktif={!iso || nomor.replace(/\D/g, '').length < 4}>
            {sibuk ? 'Memeriksa data…' : 'Cari & hubungkan'}
          </Tombol>
          {awal ? (
            <Tombol jenis="teks" onPress={() => router.replace('/')}>
              Lewati dulu
            </Tombol>
          ) : null}
        </>
      }
    >
      <Teks s={16} c="tinta2">
        {awal ? 'Satu akun bisa mendaftarkan diri sendiri dan keluarga. Mulai dengan data Anda.' : 'Tambahkan pasien yang akan Anda daftarkan, misalnya anak atau orang tua.'}
      </Teks>
      <Daftar style={{ padding: 16, gap: 18 }}>
        <Teks w={800} s={17} c="judul">
          Pernah berobat di Firdaus?
        </Teks>
        <PilihChip judul="Pasien ini adalah" pilihan={Object.entries(LABEL_HUBUNGAN) as [Hubungan, string][]} nilai={hubungan} onUbah={setHubungan} />
        <PilihChip judul="Cari dengan" pilihan={METODE} nilai={metode} onUbah={setMetode} />
        <Field label={METODE.find((m) => m[0] === metode)![1]} value={nomor} onChangeText={setNomor} keyboardType="number-pad" bantu={BANTU[metode]} />
        <FieldTanggal label="Tanggal lahir pasien" nilai={tgl} onUbah={setTgl} bantu="Untuk memastikan data milik pasien yang benar" />
      </Daftar>
      {galat && (
        <Pesan nada="galat">
          <View style={{ gap: 6 }}>
            <Teks s={14} c="tinta2">
              {galat.pesan}
            </Teks>
            {galat.saran === 'PASIEN_BARU' && (
              <Tombol jenis="teks" penuh={false} onPress={() => router.push({ pathname: '/pasien-baru', params: { hubungan } })}>
                Daftar sebagai pasien baru
              </Tombol>
            )}
          </View>
        </Pesan>
      )}
      <Tombol jenis="tonal" ikon="plus" onPress={() => router.push({ pathname: '/pasien-baru', params: { hubungan, awal: awal ?? '' } })}>
        Belum pernah berobat? Pasien baru
      </Tombol>
    </Layar>
  );
}
