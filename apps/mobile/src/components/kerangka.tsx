/**
 * Kerangka layar Android: top app bar Material, latar meja, isi bergulir dengan
 * tarik-untuk-memuat-ulang, dan pita tombol utama yang menempel di bawah.
 */
import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { Image, Pressable, RefreshControl, ScrollView, View, type StyleProp, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useWarna } from '@/lib/tema';
import { Ikon, type NamaIkon } from './ikon';
import { DemoBadge, Teks } from './ui';

export function TombolIkon({ nama, onPress, label, titik, warna }: { nama: NamaIkon; onPress: () => void; label: string; titik?: boolean; warna?: string }) {
  const w = useWarna();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={4}
      android_ripple={{ color: w.tipis, borderless: true, radius: 24 }}
      style={{ width: 48, height: 48, alignItems: 'center', justifyContent: 'center' }}
    >
      <Ikon nama={nama} ukuran={24} warna={warna ?? w.judul} />
      {titik && <View style={{ position: 'absolute', top: 12, right: 12, width: 8, height: 8, borderRadius: 4, backgroundColor: w.merah }} />}
    </Pressable>
  );
}

export function AppBar({ judul, kembali = true, kanan, demo = true, logo }: { judul: string; kembali?: boolean; kanan?: ReactNode; demo?: boolean; logo?: boolean }) {
  const w = useWarna();
  const atas = useSafeAreaInsets().top;
  return (
    <View style={{ paddingTop: atas, backgroundColor: w.meja }}>
      <View style={{ minHeight: 64, flexDirection: 'row', alignItems: 'center', paddingLeft: kembali ? 4 : 16, paddingRight: 8, gap: 4 }}>
        {kembali && <TombolIkon nama="kiri" label="Kembali" onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} />}
        {logo && (
          <View style={{ width: 30, height: 30, overflow: 'hidden', marginRight: 8 }}>
            <Image source={require('../../assets/logo-firdaus.png')} style={{ height: 30, width: 85 }} resizeMode="contain" />
          </View>
        )}
        <Teks w={800} s={21} c="judul" numberOfLines={1} style={{ flex: 1, letterSpacing: -0.2 }} accessibilityRole="header">
          {judul}
        </Teks>
        {demo && <DemoBadge />}
        {kanan}
      </View>
    </View>
  );
}

export function Layar({
  judul,
  kembali,
  kanan,
  logo,
  children,
  bawah,
  muatUlang,
  memuatUlang = false,
  gulir = true,
  style,
}: {
  judul: string;
  kembali?: boolean;
  kanan?: ReactNode;
  logo?: boolean;
  children: ReactNode;
  bawah?: ReactNode;
  muatUlang?: () => void;
  memuatUlang?: boolean;
  gulir?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const w = useWarna();
  const inset = useSafeAreaInsets();
  return (
    <View style={{ flex: 1, backgroundColor: w.meja }}>
      <AppBar judul={judul} kembali={kembali} kanan={kanan} logo={logo} />
      {gulir ? (
        <ScrollView
          contentContainerStyle={[{ paddingHorizontal: 16, paddingTop: 4, paddingBottom: bawah ? 16 : 24 + inset.bottom, gap: 12 }, style]}
          keyboardShouldPersistTaps="handled"
          refreshControl={muatUlang ? <RefreshControl refreshing={memuatUlang} onRefresh={muatUlang} colors={[w.primer]} progressBackgroundColor={w.kertas} /> : undefined}
        >
          {children}
        </ScrollView>
      ) : (
        <View style={[{ flex: 1, paddingHorizontal: 16, paddingTop: 4, gap: 12 }, style]}>{children}</View>
      )}
      {bawah && <View style={{ paddingHorizontal: 16, paddingTop: 10, paddingBottom: 14 + inset.bottom, gap: 10, backgroundColor: w.meja }}>{bawah}</View>}
    </View>
  );
}
