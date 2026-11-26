/** P1 · Pembuka: tiga manfaat, lalu masuk. Hanya tampil sekali di HP ini. */
import { router } from 'expo-router';
import * as SecureStore from 'expo-secure-store';
import { useRef, useState } from 'react';
import { Dimensions, Image, Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ikon, type NamaIkon } from '@/components/ikon';
import { DemoBadge, Teks, Tombol } from '@/components/ui';
import { useWarna } from '@/lib/tema';

const SLIDE: { ikon: NamaIkon; judul: string; isi: string }[] = [
  { ikon: 'tiket', judul: 'Ambil karcis dari rumah', isi: 'Pilih dokter, lihat sisa kuota tiap sesi, dan dapatkan nomor antrean tanpa antre di loket.' },
  { ikon: 'pin', judul: 'Antrean ikut di layar kunci', isi: 'Setelah check-in, posisi antrean tampil di layar kunci. HP berbunyi saat tinggal 3 nomor dan saat giliran Anda.' },
  { ikon: 'dok', judul: 'Hasil langsung di HP', isi: 'Hasil lab, radiologi, dan MCU terbit di aplikasi setelah divalidasi dokter, lengkap dengan PDF-nya.' },
];

export default function Sambutan() {
  const w = useWarna();
  const inset = useSafeAreaInsets();
  const lebar = Dimensions.get('window').width;
  const [ke, setKe] = useState(0);
  const gulir = useRef<any>(null);

  async function selesai() {
    await SecureStore.setItemAsync('fc.sambutan', '1');
    router.replace('/masuk');
  }

  const lanjut = () => {
    if (ke < SLIDE.length - 1) {
      gulir.current?.scrollTo({ x: (ke + 1) * lebar, animated: true });
      setKe(ke + 1);
    } else selesai();
  };

  return (
    <View style={{ flex: 1, backgroundColor: w.navy900, paddingTop: inset.top }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingTop: 16 }}>
        <Image source={require('../../assets/logo-firdaus.png')} style={{ height: 34, width: 97 }} resizeMode="contain" accessibilityLabel="Firdaus Hospital" />
        <DemoBadge />
      </View>
      <ScrollView
        ref={gulir}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onMomentumScrollEnd={(e) => setKe(Math.round(e.nativeEvent.contentOffset.x / lebar))}
        style={{ flex: 1 }}
      >
        {SLIDE.map((s) => (
          <View key={s.judul} style={{ width: lebar, paddingHorizontal: 28, justifyContent: 'center', gap: 18 }}>
            <View style={{ width: 72, height: 72, borderRadius: 36, backgroundColor: '#1E2E4C', alignItems: 'center', justifyContent: 'center' }}>
              <Ikon nama={s.ikon} ukuran={32} warna="#B7C8E9" />
            </View>
            <Teks w={800} s={34} style={{ color: '#FFFFFF', letterSpacing: -0.6 }} accessibilityRole="header">
              {s.judul}
            </Teks>
            <Teks s={17} style={{ color: '#C9D3E6' }}>
              {s.isi}
            </Teks>
          </View>
        ))}
      </ScrollView>
      <View style={{ paddingHorizontal: 20, paddingBottom: inset.bottom + 20, gap: 18 }}>
        <View style={{ flexDirection: 'row', gap: 6, justifyContent: 'center' }} accessibilityLabel={`Halaman ${ke + 1} dari ${SLIDE.length}`}>
          {SLIDE.map((_, i) => (
            <View key={i} style={{ width: i === ke ? 24 : 8, height: 8, borderRadius: 4, backgroundColor: i === ke ? '#B7C8E9' : '#2F4670' }} />
          ))}
        </View>
        <Tombol besar jenis="tonal" onPress={lanjut}>
          {ke < SLIDE.length - 1 ? 'Lanjut' : 'Mulai'}
        </Tombol>
        <Pressable onPress={selesai} accessibilityRole="button" style={{ minHeight: 48, alignItems: 'center', justifyContent: 'center', opacity: ke < SLIDE.length - 1 ? 1 : 0 }} disabled={ke >= SLIDE.length - 1}>
          <Teks w={700} s={15} style={{ color: '#C9D3E6' }}>
            Lewati
          </Teks>
        </Pressable>
      </View>
    </View>
  );
}
