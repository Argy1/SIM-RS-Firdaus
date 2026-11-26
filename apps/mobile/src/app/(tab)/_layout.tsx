import { Tabs } from 'expo-router';
import { Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { ComponentProps } from 'react';
import { Ikon, type NamaIkon } from '@/components/ikon';
import { FONT, useWarna } from '@/lib/tema';

type PropsBilah = Parameters<NonNullable<ComponentProps<typeof Tabs>['tabBar']>>[0];

const TUJUAN: Record<string, { label: string; ikon: NamaIkon }> = {
  index: { label: 'Beranda', ikon: 'rumah' },
  karcis: { label: 'Karcis', ikon: 'tiket' },
  hasil: { label: 'Hasil', ikon: 'dok' },
  akun: { label: 'Akun', ikon: 'akun' },
};

/** Bilah navigasi Material 3: empat tujuan, pil aktif navy-container. */
function BilahNavigasi({ state, navigateToTab }: PropsBilah) {
  const w = useWarna();
  const bawah = useSafeAreaInsets().bottom;
  return (
    <View style={{ flexDirection: 'row', backgroundColor: w.navbar, paddingBottom: bawah, height: 80 + bawah }} accessibilityRole="tablist">
      {state.routes.map((r, i) => {
        const t = TUJUAN[r.name];
        if (!t) return null;
        const aktif = state.index === i;
        return (
          <Pressable
            key={r.key}
            accessibilityRole="tab"
            accessibilityState={{ selected: aktif }}
            accessibilityLabel={t.label}
            onPress={() => !aktif && navigateToTab(r.key)}
            style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 4 }}
          >
            <View style={{ width: 64, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: aktif ? w.wadah : 'transparent' }}>
              <Ikon nama={t.ikon} ukuran={22} warna={aktif ? w.onWadah : w.tinta2} tebal={aktif ? 2.1 : 1.8} />
            </View>
            <Text style={{ fontFamily: FONT[aktif ? 800 : 700], fontSize: 12, color: aktif ? w.judul : w.tinta2 }}>{t.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export default function TataLetakTab() {
  return (
    <Tabs tabBar={(p) => <BilahNavigasi {...p} />} screenOptions={{ headerShown: false, animation: 'fade' }}>
      <Tabs.Screen name="index" />
      <Tabs.Screen name="karcis" />
      <Tabs.Screen name="hasil" />
      <Tabs.Screen name="akun" />
    </Tabs>
  );
}
