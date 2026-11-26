/**
 * Komponen dasar Karcis Antrean untuk Android: teks Manrope, karcis bertepi sobek,
 * baris struk bertitik, potongan sesi, tombol navy, chip, status, dan pesan.
 */
import { useState, type ReactNode } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View, type LayoutChangeEvent, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import Svg, { Line, Path } from 'react-native-svg';
import { FONT, useWarna, type Warna } from '@/lib/tema';
import { Ikon, type NamaIkon } from './ikon';

// ── Teks ──

type Bobot = 500 | 600 | 700 | 800;
export function Teks({
  w = 500,
  s = 16,
  c = 'tinta',
  num,
  style,
  children,
  ...rest
}: {
  w?: Bobot;
  s?: number;
  c?: keyof Warna;
  num?: boolean;
  style?: StyleProp<TextStyle>;
  children?: ReactNode;
  numberOfLines?: number;
  selectable?: boolean;
  accessibilityRole?: 'header' | 'text' | 'link';
  onPress?: () => void;
}) {
  const warna = useWarna();
  return (
    <Text
      {...rest}
      style={[
        { fontFamily: FONT[w], fontSize: s, lineHeight: Math.round(s * (s >= 28 ? 1.15 : 1.45)), color: warna[c] },
        num && { fontVariant: ['tabular-nums'] },
        style,
      ]}
    >
      {children}
    </Text>
  );
}

/** Kop karcis & label struk: huruf besar berjarak (hanya di dalam karcis). */
export function Kop({ children, style }: { children: ReactNode; style?: StyleProp<TextStyle> }) {
  const w = useWarna();
  return <Text style={[{ fontFamily: FONT[800], fontSize: 12, letterSpacing: 2.4, color: w.kop, textTransform: 'uppercase' }, style]}>{children}</Text>;
}
export function Label({ children, style }: { children: ReactNode; style?: StyleProp<TextStyle> }) {
  const w = useWarna();
  return <Text style={[{ fontFamily: FONT[800], fontSize: 12, letterSpacing: 1.7, color: w.tinta3, textTransform: 'uppercase' }, style]}>{children}</Text>;
}

// ── Kertas bertepi sobek ──

const GIGI = 14;
const DALAM = 7;

function jalurKarcis(W: number, H: number, atas = true, bawah = true) {
  const n = Math.max(1, Math.round(W / GIGI));
  const g = W / n;
  let d = `M0 ${atas ? DALAM : 0}`;
  if (atas) for (let i = 0; i < n; i++) d += ` L${i * g + g / 2} 0 L${(i + 1) * g} ${DALAM}`;
  else d += ` L${W} 0`;
  d += ` L${W} ${H - (bawah ? DALAM : 0)}`;
  if (bawah) for (let i = n; i > 0; i--) d += ` L${i * g - g / 2} ${H} L${(i - 1) * g} ${H - DALAM}`;
  else d += ` L0 ${H}`;
  return d + ' Z';
}

function jalurPotongan(W: number, H: number) {
  const n = Math.max(1, Math.round(H / GIGI));
  const g = H / n;
  let d = `M${DALAM} 0 L${W} 0 L${W} ${H} L${DALAM} ${H}`;
  for (let i = n; i > 0; i--) d += ` L0 ${i * g - g / 2} L${DALAM} ${(i - 1) * g}`;
  return d + ' Z';
}

function KertasLatar({ ukuran, jalur, warna, bayang, datar }: { ukuran: { w: number; h: number }; jalur: (w: number, h: number) => string; warna: string; bayang: string; datar?: boolean }) {
  if (!ukuran.w) return null;
  const d = jalur(ukuran.w, ukuran.h);
  return (
    <Svg width={ukuran.w} height={ukuran.h + 12} style={StyleSheet.absoluteFill} pointerEvents="none">
      {!datar && (
        <>
          <Path d={d} fill={bayang} opacity={0.5} transform="translate(0 6)" />
          <Path d={d} fill={bayang} opacity={0.6} transform="translate(0 2)" />
        </>
      )}
      <Path d={d} fill={warna} />
    </Svg>
  );
}

export function Karcis({ children, style, warnaKertas, tanpaAtas }: { children: ReactNode; style?: StyleProp<ViewStyle>; warnaKertas?: string; tanpaAtas?: boolean }) {
  const w = useWarna();
  const [uk, setUk] = useState({ w: 0, h: 0 });
  const ukur = (e: LayoutChangeEvent) => setUk({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height });
  return (
    <View onLayout={ukur} style={[{ paddingHorizontal: 18, paddingTop: tanpaAtas ? 16 : 22, paddingBottom: 26 }, style]}>
      <KertasLatar ukuran={uk} jalur={(a, b) => jalurKarcis(a, b, !tanpaAtas)} warna={warnaKertas ?? w.kertas} bayang={w.bayang} />
      {children}
    </View>
  );
}

/** Potongan sesi: kertas sobek di tepi kiri (rencana harian, pilihan sesi, karcis ringkas). */
export function Potongan({ children, pilih, penuh, style, onPress, label }: { children: ReactNode; pilih?: boolean; penuh?: boolean; style?: StyleProp<ViewStyle>; onPress?: () => void; label?: string }) {
  const w = useWarna();
  const [uk, setUk] = useState({ w: 0, h: 0 });
  const isi = (
    <View onLayout={(e) => setUk({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })} style={[{ paddingLeft: 24, paddingRight: 14, paddingVertical: 12 }, style]}>
      <KertasLatar ukuran={uk} jalur={jalurPotongan} warna={penuh ? w.batal : pilih ? w.wadah : w.kertas} bayang={w.bayang} datar={penuh} />
      {children}
    </View>
  );
  if (!onPress) return isi;
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label} android_ripple={{ color: w.tipis }} style={({ pressed }) => pressed && { opacity: 0.85 }}>
      {isi}
    </Pressable>
  );
}

/** Garis perforasi putus-putus selebar karcis. */
export function Sobek({ tepi = 18 }: { tepi?: number }) {
  const w = useWarna();
  return (
    <View style={{ height: 2, marginHorizontal: -tepi, marginVertical: 12 }}>
      <Svg width="100%" height={2}>
        <Line x1="0" y1="1" x2="100%" y2="1" stroke={w.titik} strokeWidth={2} strokeDasharray="6 5" />
      </Svg>
    </View>
  );
}

/** Garis bertitik/putus-putus yang konsisten di Android (borderStyle dashed tidak andal). */
export function Garis({ jenis = 'titik', warna, tegak, panjang, style }: { jenis?: 'titik' | 'putus'; warna?: string; tegak?: boolean; panjang?: number; style?: StyleProp<ViewStyle> }) {
  const w = useWarna();
  const c = warna ?? (jenis === 'titik' ? w.titik : w.garis);
  const dash = jenis === 'titik' ? '0.1 4' : '5 4';
  if (tegak)
    return (
      <View style={[{ width: 2, height: panjang ?? 14 }, style]}>
        <Svg width={2} height="100%">
          <Line x1="1" y1="1" x2="1" y2="100%" stroke={c} strokeWidth={2} strokeDasharray={dash} strokeLinecap="round" />
        </Svg>
      </View>
    );
  return (
    <View style={[{ height: 2 }, style]}>
      <Svg width="100%" height={2}>
        <Line x1="1" y1="1" x2="100%" y2="1" stroke={c} strokeWidth={2} strokeDasharray={dash} strokeLinecap={jenis === 'titik' ? 'round' : 'butt'} />
      </Svg>
    </View>
  );
}

function Titik({ warna }: { warna: string }) {
  return (
    <View style={{ flex: 1, minWidth: 12, height: 2, marginHorizontal: 8, marginBottom: 4, alignSelf: 'flex-end' }}>
      <Svg width="100%" height={2}>
        <Line x1="1" y1="1" x2="100%" y2="1" stroke={warna} strokeWidth={2} strokeDasharray="0.1 4" strokeLinecap="round" />
      </Svg>
    </View>
  );
}

/** Baris struk: label · titik penuntun · nilai. */
export function Baris({ label, nilai, warnaNilai, num, kecil }: { label: string; nilai: ReactNode; warnaNilai?: keyof Warna; num?: boolean; kecil?: boolean }) {
  const w = useWarna();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'flex-end', paddingVertical: 3 }} accessible accessibilityLabel={`${label}: ${typeof nilai === 'string' ? nilai : ''}`}>
      <Teks s={kecil ? 14 : 15} c="tinta3">
        {label}
      </Teks>
      <Titik warna={w.titik} />
      {typeof nilai === 'string' || typeof nilai === 'number' ? (
        <Teks s={kecil ? 14 : 15} w={700} c={warnaNilai ?? 'tinta'} num={num} style={{ textAlign: 'right', flexShrink: 1 }}>
          {nilai}
        </Teks>
      ) : (
        nilai
      )}
    </View>
  );
}

// ── Tombol ──

type JenisTombol = 'isi' | 'tonal' | 'garis' | 'teks';
export function Tombol({
  children,
  onPress,
  jenis = 'isi',
  ikon,
  besar,
  penuh = true,
  sibuk,
  nonaktif,
  style,
}: {
  children: ReactNode;
  onPress?: () => void;
  jenis?: JenisTombol;
  ikon?: NamaIkon;
  besar?: boolean;
  penuh?: boolean;
  sibuk?: boolean;
  nonaktif?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const w = useWarna();
  const mati = nonaktif || sibuk;
  const latar = mati ? (jenis === 'teks' || jenis === 'garis' ? 'transparent' : w.nonaktif) : jenis === 'isi' ? w.primer : jenis === 'tonal' ? w.wadah : 'transparent';
  const teks = mati ? w.nonaktifTeks : jenis === 'isi' ? w.onPrimer : jenis === 'tonal' ? w.onWadah : w.primer;
  return (
    <View style={[{ borderRadius: besar ? 28 : 24, overflow: 'hidden', alignSelf: penuh ? 'stretch' : 'flex-start' }, style]}>
      <Pressable
        onPress={mati ? undefined : onPress}
        accessibilityRole="button"
        accessibilityState={{ disabled: !!mati, busy: !!sibuk }}
        android_ripple={{ color: jenis === 'isi' ? 'rgba(255,255,255,0.22)' : w.tipis }}
        style={{
          minHeight: besar ? 56 : 48,
          paddingHorizontal: jenis === 'teks' ? 12 : 22,
          backgroundColor: latar,
          borderWidth: jenis === 'garis' && !mati ? 1.5 : 0,
          borderColor: w.outline,
          borderRadius: besar ? 28 : 24,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 8,
        }}
      >
        {sibuk ? <ActivityIndicator size="small" color={teks} /> : ikon ? <Ikon nama={ikon} ukuran={19} warna={teks} /> : null}
        <Text style={{ fontFamily: FONT[besar ? 800 : 700], fontSize: besar ? 17 : 15, color: teks }}>{children}</Text>
      </Pressable>
    </View>
  );
}

/** Pita tombol utama di bawah layar. */
export function PitaAksi({ children }: { children: ReactNode }) {
  const w = useWarna();
  return <View style={{ paddingHorizontal: 16, paddingTop: 10, paddingBottom: 14, gap: 10, backgroundColor: w.meja }}>{children}</View>;
}

// ── Chip & status ──

export function Chip({ children, pilih, onPress, ikon, nonaktif }: { children: ReactNode; pilih?: boolean; onPress?: () => void; ikon?: NamaIkon; nonaktif?: boolean }) {
  const w = useWarna();
  return (
    <Pressable
      onPress={nonaktif ? undefined : onPress}
      accessibilityRole="radio"
      accessibilityState={{ checked: !!pilih, disabled: !!nonaktif }}
      style={{
        minHeight: 40,
        paddingHorizontal: 14,
        borderRadius: 8,
        backgroundColor: nonaktif ? w.batal : pilih ? w.wadah : w.kertas,
        borderWidth: pilih || nonaktif ? 0 : 1,
        borderColor: w.outlineChip,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
      }}
    >
      {pilih ? <Ikon nama="centang" ukuran={16} warna={w.onWadah} tebal={2.4} /> : ikon ? <Ikon nama={ikon} ukuran={16} warna={w.tinta2} /> : null}
      <Text style={{ fontFamily: FONT[700], fontSize: 14, color: nonaktif ? w.tinta3 : pilih ? w.onWadah : w.tinta2 }}>{children}</Text>
    </Pressable>
  );
}

type NadaStatus = 'navy' | 'wadah' | 'abu' | 'merah' | 'koral' | 'garis';
export function Status({ children, nada = 'navy', tengah }: { children: ReactNode; nada?: NadaStatus; tengah?: boolean }) {
  const w = useWarna();
  const [bg, fg] =
    nada === 'navy' ? [w.tipis, w.primer] : nada === 'wadah' ? [w.wadah, w.onWadah] : nada === 'abu' ? [w.batal, w.tinta3] : nada === 'merah' ? [w.merahTipis, w.merah] : nada === 'koral' ? [w.koral, w.onKoral] : [w.kertas, w.tinta];
  return (
    <View style={{ backgroundColor: bg, borderRadius: 8, paddingHorizontal: 8, minHeight: 24, justifyContent: 'center', alignSelf: tengah ? 'center' : 'flex-start', borderWidth: nada === 'garis' ? 1 : 0, borderColor: w.outlineChip }}>
      <Text style={{ fontFamily: FONT[800], fontSize: 12, color: fg }}>{children}</Text>
    </View>
  );
}

/** Penanda koral: hanya "Sedang dipanggil" / "Giliran Anda". */
export function Penanda({ children, tengah }: { children: ReactNode; tengah?: boolean }) {
  const w = useWarna();
  return (
    <View style={{ backgroundColor: w.koral, borderRadius: 4, paddingHorizontal: 10, paddingVertical: 5, alignSelf: tengah ? 'center' : 'flex-start' }}>
      <Text style={{ fontFamily: FONT[800], fontSize: 14, color: w.onKoral, fontVariant: ['tabular-nums'] }}>{children}</Text>
    </View>
  );
}

export function DemoBadge() {
  const w = useWarna();
  return (
    <View style={{ backgroundColor: w.demo, borderRadius: 6, paddingHorizontal: 8, paddingVertical: 3 }}>
      <Text style={{ fontFamily: FONT[800], fontSize: 11, letterSpacing: 1.1, color: w.demoTeks }}>MODE DEMO</Text>
    </View>
  );
}

/** Titik kuota: navy = sisa, cincin = terpakai; selalu bersama tulisan jumlah. */
export function Pips({ sisa, total, maks = 7 }: { sisa: number; total: number; maks?: number }) {
  const w = useWarna();
  const n = Math.min(total, maks);
  const isi = total > maks ? Math.round((sisa / total) * maks) : sisa;
  return (
    <View style={{ flexDirection: 'row', gap: 3 }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {Array.from({ length: n }, (_, i) => (
        <View key={i} style={{ width: 9, height: 9, borderRadius: 5, backgroundColor: i < isi ? w.primer : 'transparent', borderWidth: i < isi ? 0 : 1.5, borderColor: w.titik }} />
      ))}
    </View>
  );
}

// ── Pesan & daftar ──

export function Pesan({ children, ikon = 'info', nada = 'biasa' }: { children: ReactNode; ikon?: NamaIkon; nada?: 'biasa' | 'peringatan' | 'galat' }) {
  const w = useWarna();
  const warnaIkon = nada === 'biasa' ? w.primer : w.merah;
  return (
    <View
      style={{ flexDirection: 'row', gap: 10, backgroundColor: w.kertas, borderRadius: 14, padding: 14, borderWidth: nada === 'biasa' ? 1 : 1.5, borderColor: nada === 'biasa' ? w.garis : w.merah }}
      accessibilityRole={nada === 'biasa' ? undefined : 'alert'}
    >
      <View style={{ paddingTop: 1 }}>
        <Ikon nama={nada === 'biasa' ? ikon : 'peringatan'} ukuran={20} warna={warnaIkon} />
      </View>
      <View style={{ flex: 1 }}>{typeof children === 'string' ? <Teks s={14} c="tinta2">{children}</Teks> : children}</View>
    </View>
  );
}

export function Daftar({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const w = useWarna();
  return <View style={[{ backgroundColor: w.kertas, borderRadius: 16, overflow: 'hidden', elevation: 0, borderWidth: StyleSheet.hairlineWidth, borderColor: w.garis }, style]}>{children}</View>;
}

export function Butir({
  judul,
  sub,
  ikon,
  kiri,
  kanan,
  onPress,
  akhir,
  label,
}: {
  judul: ReactNode;
  sub?: ReactNode;
  ikon?: NamaIkon;
  kiri?: ReactNode;
  kanan?: ReactNode;
  onPress?: () => void;
  akhir?: boolean;
  label?: string;
}) {
  const w = useWarna();
  const isi = (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingVertical: 12, minHeight: 64, borderBottomWidth: akhir ? 0 : StyleSheet.hairlineWidth, borderColor: w.garis }}>
      {kiri ??
        (ikon && (
          <View style={{ width: 40, height: 40, borderRadius: 12, backgroundColor: w.tipis, alignItems: 'center', justifyContent: 'center' }}>
            <Ikon nama={ikon} ukuran={20} warna={w.primer} />
          </View>
        ))}
      <View style={{ flex: 1, gap: 1 }}>
        {typeof judul === 'string' ? <Teks w={700} s={15}>{judul}</Teks> : judul}
        {typeof sub === 'string' ? <Teks s={13} c="tinta3">{sub}</Teks> : sub}
      </View>
      {kanan ?? (onPress ? <Ikon nama="kanan" ukuran={18} warna={w.tinta3} /> : null)}
    </View>
  );
  if (!onPress) return isi;
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label} android_ripple={{ color: w.tipis }}>
      {isi}
    </Pressable>
  );
}

export function Avatar({ nama, ukuran = 40 }: { nama: string; ukuran?: number }) {
  const w = useWarna();
  const inisial = nama
    .replace(/^(dr|drg|Ny|Tn|An)\.?\s+/i, '')
    .split(/\s+/)
    .filter((k) => /^[A-Za-z]/.test(k))
    .slice(0, 2)
    .map((k) => k[0].toUpperCase())
    .join('');
  return (
    <View style={{ width: ukuran, height: ukuran, borderRadius: ukuran / 2, backgroundColor: w.wadah, alignItems: 'center', justifyContent: 'center' }}>
      <Text style={{ fontFamily: FONT[800], fontSize: ukuran * 0.36, color: w.onWadah }}>{inisial}</Text>
    </View>
  );
}

export function SubJudul({ children, style }: { children: ReactNode; style?: StyleProp<TextStyle> }) {
  return (
    <Teks w={800} s={15} c="tinta2" style={[{ marginTop: 8, marginBottom: -2, marginHorizontal: 2 }, style]} accessibilityRole="header">
      {children}
    </Teks>
  );
}

export function Kosong({ judul, ket, ikon = 'tiket', children }: { judul: string; ket?: string; ikon?: NamaIkon; children?: ReactNode }) {
  const w = useWarna();
  return (
    <View style={{ alignItems: 'center', paddingVertical: 36, paddingHorizontal: 24, gap: 10 }}>
      <View style={{ width: 64, height: 64, borderRadius: 32, backgroundColor: w.tipis, alignItems: 'center', justifyContent: 'center' }}>
        <Ikon nama={ikon} ukuran={28} warna={w.primer} />
      </View>
      <Teks w={800} s={18} c="judul" style={{ textAlign: 'center' }}>
        {judul}
      </Teks>
      {ket && (
        <Teks s={15} c="tinta2" style={{ textAlign: 'center' }}>
          {ket}
        </Teks>
      )}
      {children}
    </View>
  );
}

export function Memuat({ teks = 'Memuat…' }: { teks?: string }) {
  const w = useWarna();
  return (
    <View style={{ paddingVertical: 48, alignItems: 'center', gap: 12 }} accessibilityLiveRegion="polite">
      <ActivityIndicator color={w.primer} />
      <Teks s={14} c="tinta3">
        {teks}
      </Teks>
    </View>
  );
}

export function Galat({ pesan, ulang }: { pesan: string; ulang?: () => void }) {
  return (
    <View style={{ gap: 12, paddingVertical: 12 }}>
      <Pesan nada="galat">{pesan}</Pesan>
      {ulang && (
        <Tombol jenis="tonal" ikon="ulang" onPress={ulang}>
          Coba lagi
        </Tombol>
      )}
    </View>
  );
}
