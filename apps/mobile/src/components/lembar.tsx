/** Lembar bawah Material (bottom sheet) dengan scrim; tombol Kembali Android menutupnya. */
import type { ReactNode } from 'react';
import { Dimensions, Modal, Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useWarna } from '@/lib/tema';
import { Teks } from './ui';

export function Lembar({ buka, tutup, judul, children }: { buka: boolean; tutup: () => void; judul: string; children: ReactNode }) {
  const w = useWarna();
  const bawah = useSafeAreaInsets().bottom;
  return (
    <Modal visible={buka} transparent animationType="slide" onRequestClose={tutup} statusBarTranslucent navigationBarTranslucent>
      <View style={{ flex: 1, justifyContent: 'flex-end' }}>
        <Pressable style={{ position: 'absolute', top: 0, bottom: 0, left: 0, right: 0, backgroundColor: 'rgba(15,31,61,0.36)' }} onPress={tutup} accessibilityLabel="Tutup" />
        <View style={{ backgroundColor: w.kertas, borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingHorizontal: 16, paddingTop: 10, paddingBottom: 12 + bawah }} accessibilityViewIsModal>
          <View style={{ width: 32, height: 4, borderRadius: 2, backgroundColor: w.titik, alignSelf: 'center', marginBottom: 14 }} />
          <Teks w={800} s={19} c="judul" style={{ marginHorizontal: 4, marginBottom: 6 }} accessibilityRole="header">
            {judul}
          </Teks>
          <ScrollView style={{ maxHeight: Dimensions.get('window').height * 0.62 }}>{children}</ScrollView>
        </View>
      </View>
    </Modal>
  );
}
