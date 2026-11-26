import { Stack, router, useSegments } from 'expo-router';
import * as SecureStore from 'expo-secure-store';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { PaperProvider } from 'react-native-paper';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { muatPenyimpanan } from '@/lib/api';
import { dengarKetukan, siapkanNotifikasi } from '@/lib/notif';
import { PenyediaAplikasi, useSesi } from '@/lib/penyedia';
import { PenyediaTema, useTema } from '@/lib/tema';
import { muatSelisih } from '@/lib/waktu';

SplashScreen.preventAutoHideAsync().catch(() => {});

/** Layar yang boleh dibuka tanpa masuk. */
const PUBLIK = new Set(['sambutan', 'masuk']);

function Penjaga() {
  const sesi = useSesi();
  const seg = useSegments();
  const { gelap, w } = useTema();
  const [sudahSambutan, setSudahSambutan] = useState<boolean | null>(null);

  useEffect(() => {
    SecureStore.getItemAsync('fc.sambutan').then((v) => setSudahSambutan(v === '1'));
  }, []);

  useEffect(() => {
    if (sudahSambutan === null) return;
    const atas = seg[0] ?? '';
    if (!sesi && !PUBLIK.has(atas)) router.replace(sudahSambutan ? '/masuk' : '/sambutan');
    else if (sesi && PUBLIK.has(atas)) router.replace('/');
    SplashScreen.hideAsync().catch(() => {});
  }, [sesi, seg, sudahSambutan]);

  useEffect(() => {
    if (!sesi) return;
    siapkanNotifikasi().catch(() => {});
    return dengarKetukan();
  }, [sesi]);

  return (
    <>
      <StatusBar style={gelap ? 'light' : 'dark'} />
      <Stack screenOptions={{ headerShown: false, animation: 'slide_from_right', contentStyle: { backgroundColor: w.meja } }}>
        <Stack.Screen name="(tab)" options={{ animation: 'fade' }} />
        <Stack.Screen name="sambutan" options={{ animation: 'fade' }} />
        <Stack.Screen name="masuk" options={{ animation: 'fade' }} />
      </Stack>
    </>
  );
}

export default function TataLetakAkar() {
  const [siap, setSiap] = useState(false);
  useEffect(() => {
    muatPenyimpanan()
      .then(() => muatSelisih())
      .finally(() => setSiap(true));
  }, []);
  if (!siap) return null;
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <PenyediaTema>
          {(paper) => (
            <PaperProvider theme={paper}>
              <PenyediaAplikasi>
                <Penjaga />
              </PenyediaAplikasi>
            </PaperProvider>
          )}
        </PenyediaTema>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
