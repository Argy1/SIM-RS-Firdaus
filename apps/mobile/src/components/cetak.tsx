/**
 * Gerak khas: karcis keluar dari celah cetak (2,2 detik, ease-out), lalu cap
 * TERDAFTAR mendarat. Tanpa animasi bila "Kurangi gerakan" aktif di HP.
 */
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { AccessibilityInfo, Animated, Easing, View } from 'react-native';

export function CelahCetak({ cetak, children, onSelesai }: { cetak: boolean; children: ReactNode; onSelesai?: () => void }) {
  const [tinggi, setTinggi] = useState(0);
  const geser = useRef(new Animated.Value(0)).current;
  const sudah = useRef(false);

  useEffect(() => {
    if (!cetak || !tinggi || sudah.current) return;
    sudah.current = true;
    AccessibilityInfo.isReduceMotionEnabled().then((kurang) => {
      if (kurang) {
        geser.setValue(0);
        onSelesai?.();
        return;
      }
      geser.setValue(-tinggi);
      Animated.timing(geser, { toValue: 0, duration: 2200, easing: Easing.bezier(0.16, 1, 0.3, 1), useNativeDriver: true }).start(() => onSelesai?.());
    });
  }, [cetak, tinggi, geser, onSelesai]);

  return (
    <View>
      {cetak && <View style={{ height: 14, marginHorizontal: 6, borderRadius: 8, backgroundColor: '#1B2232', zIndex: 2 }} accessibilityElementsHidden />}
      <View style={{ overflow: 'hidden', marginTop: cetak ? -7 : 0, paddingHorizontal: cetak ? 8 : 0, paddingBottom: cetak ? 14 : 0 }}>
        <Animated.View onLayout={(e) => setTinggi(e.nativeEvent.layout.height)} style={{ transform: [{ translateY: geser }] }}>
          {children}
        </Animated.View>
      </View>
    </View>
  );
}

/** Cap yang mendarat: skala 1,6 → 1 dengan sedikit pantulan. */
export function CapMendarat({ tampil, children }: { tampil: boolean; children: ReactNode }) {
  const skala = useRef(new Animated.Value(tampil ? 1 : 1.6)).current;
  const pudar = useRef(new Animated.Value(tampil ? 1 : 0)).current;
  useEffect(() => {
    if (!tampil) return;
    AccessibilityInfo.isReduceMotionEnabled().then((kurang) => {
      if (kurang) {
        skala.setValue(1);
        pudar.setValue(1);
        return;
      }
      Animated.parallel([
        Animated.spring(skala, { toValue: 1, friction: 5, tension: 120, useNativeDriver: true }),
        Animated.timing(pudar, { toValue: 1, duration: 180, useNativeDriver: true }),
      ]).start();
    });
  }, [tampil, skala, pudar]);
  return <Animated.View style={{ position: 'absolute', right: 0, top: 0, left: 0, bottom: 0, opacity: pudar, transform: [{ scale: skala }] }} pointerEvents="none">{children}</Animated.View>;
}
