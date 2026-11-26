/** P3 · Persetujuan privasi (sekali per akun, per versi kebijakan). */
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { Checkbox } from 'react-native-paper';
import { Layar } from '@/components/kerangka';
import { Ikon } from '@/components/ikon';
import { Karcis, Kop, Pesan, Teks, Tombol } from '@/components/ui';
import { api, pesanGalat } from '@/lib/api';
import { useWarna } from '@/lib/tema';

const VERSI = '2026-11';
const POIN = [
  'Data identitas dan nomor HP dipakai untuk pendaftaran dan pemberitahuan jadwal Anda.',
  'Data kepesertaan BPJS dicek ke BPJS Kesehatan hanya saat Anda mendaftar dengan BPJS.',
  'Hasil pemeriksaan hanya bisa dibuka oleh akun yang terhubung dengan pasien.',
  'Anda bisa meminta salinan atau penghapusan data lewat customer care.',
];

export default function Persetujuan() {
  const w = useWarna();
  const { lanjut } = useLocalSearchParams<{ lanjut?: string }>();
  const [centang, setCentang] = useState(false);
  const [galat, setGalat] = useState<string | null>(null);
  const [sibuk, setSibuk] = useState(false);

  async function setuju() {
    setSibuk(true);
    try {
      await api('/akun/persetujuan', { body: { versi: VERSI } });
      if (lanjut === 'hubungkan') router.replace({ pathname: '/hubungkan', params: { awal: '1' } });
      else router.replace('/');
    } catch (e) {
      setGalat(pesanGalat(e, 'Gagal menyimpan persetujuan.'));
      setSibuk(false);
    }
  }

  return (
    <Layar
      judul="Persetujuan privasi"
      kembali={false}
      bawah={
        <Tombol onPress={setuju} sibuk={sibuk} nonaktif={!centang}>
          Setuju dan lanjut
        </Tombol>
      }
    >
      <Teks s={16} c="tinta2">
        Sebelum memakai Firdaus Care, mohon baca ringkasan cara kami menjaga data Anda.
      </Teks>
      <Karcis>
        <Kop>Ringkasan kebijakan privasi · versi {VERSI}</Kop>
        <View style={{ marginTop: 14, gap: 12 }}>
          {POIN.map((p) => (
            <View key={p} style={{ flexDirection: 'row', gap: 10 }}>
              <Ikon nama="centang" ukuran={20} warna={w.primer} tebal={2.2} />
              <Teks s={16} style={{ flex: 1 }}>
                {p}
              </Teks>
            </View>
          ))}
        </View>
      </Karcis>
      <Pressable
        onPress={() => setCentang(!centang)}
        accessibilityRole="checkbox"
        accessibilityState={{ checked: centang }}
        style={{ flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: w.kertas, borderRadius: 14, padding: 10, borderWidth: 1, borderColor: w.garis }}
      >
        <Checkbox status={centang ? 'checked' : 'unchecked'} color={w.primer} uncheckedColor={w.outline} />
        <Teks s={16} style={{ flex: 1 }}>
          Saya sudah membaca dan menyetujui kebijakan privasi Firdaus Hospital.
        </Teks>
      </Pressable>
      {galat && <Pesan nada="galat">{galat}</Pesan>}
    </Layar>
  );
}
