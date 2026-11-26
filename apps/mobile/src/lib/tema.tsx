/**
 * Tema Material 3 bergaya Karcis Antrean (lihat DESIGN.md → Android app). Warna RS
 * tetap (tanpa warna dinamis wallpaper); terang/gelap mengikuti HP kecuali pasien
 * memaksanya dari Akun → Profil & pengaturan.
 */
import * as SecureStore from 'expo-secure-store';
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useColorScheme } from 'react-native';
import { MD3DarkTheme, MD3LightTheme, type MD3Theme } from 'react-native-paper';

export type Warna = {
  meja: string;
  layar: string;
  kertas: string;
  tinta: string;
  tinta2: string;
  tinta3: string;
  judul: string;
  primer: string;
  onPrimer: string;
  wadah: string;
  onWadah: string;
  tipis: string;
  titik: string;
  garis: string;
  navbar: string;
  kop: string;
  koral: string;
  koralTua: string;
  onKoral: string;
  merah: string;
  merahTipis: string;
  batal: string;
  nonaktif: string;
  nonaktifTeks: string;
  outline: string;
  outlineChip: string;
  snackbar: string;
  bayang: string;
  navy900: string;
  demo: string;
  demoTeks: string;
};

export const TERANG: Warna = {
  meja: '#E6EAF0',
  layar: '#F6F7FA',
  kertas: '#FFFFFF',
  tinta: '#111827',
  tinta2: '#3F4859',
  tinta3: '#5D6676',
  judul: '#0F1F3D',
  primer: '#1C3968',
  onPrimer: '#FFFFFF',
  wadah: '#D6DEEE',
  onWadah: '#0F1F3D',
  tipis: '#EEF2F8',
  titik: '#B9C1CE',
  garis: '#D3D9E2',
  navbar: '#ECEFF4',
  kop: '#1C3968',
  koral: '#F37A74',
  koralTua: '#B8433C',
  onKoral: '#0F1F3D',
  merah: '#B3261E',
  merahTipis: '#FBE7E5',
  batal: '#ECEEF2',
  nonaktif: '#E1E4EA',
  nonaktifTeks: '#5D6676',
  outline: '#7D8AA0',
  outlineChip: '#A9B2C1',
  snackbar: '#2B313C',
  bayang: 'rgba(15,31,61,0.12)',
  navy900: '#0F1F3D',
  demo: '#FFE7B0',
  demoTeks: '#7A4B00',
};

export const GELAP: Warna = {
  meja: '#0E1626',
  layar: '#131C2D',
  kertas: '#1C2739',
  tinta: '#E8EDF5',
  tinta2: '#B9C3D3',
  tinta3: '#93A0B4',
  judul: '#E8EDF5',
  primer: '#B7C8E9',
  onPrimer: '#0F1F3D',
  wadah: '#2B3D5E',
  onWadah: '#DCE4F3',
  tipis: '#1E2B42',
  titik: '#4A5872',
  garis: '#2C3A51',
  navbar: '#161F31',
  kop: '#A9BDE4',
  koral: '#F37A74',
  koralTua: '#F7A39E',
  onKoral: '#0F1F3D',
  merah: '#F2B8B5',
  merahTipis: '#4A2326',
  batal: '#1E2738',
  nonaktif: '#232E42',
  nonaktifTeks: '#93A0B4',
  outline: '#6F7D94',
  outlineChip: '#4A5872',
  snackbar: '#E3E8F0',
  bayang: 'rgba(0,0,0,0.45)',
  navy900: '#0F1F3D',
  demo: '#FFE7B0',
  demoTeks: '#7A4B00',
};

/** Satu ketebalan = satu berkas Manrope (Android tidak mensintesis ketebalan font kustom). */
export const FONT = {
  500: 'Manrope-Medium',
  600: 'Manrope-SemiBold',
  700: 'Manrope-Bold',
  800: 'Manrope-ExtraBold',
} as const;

const KELUARGA: Record<string, string> = { display: FONT[800], headline: FONT[800], title: FONT[800], label: FONT[700], body: FONT[500], default: FONT[500] };
const fonts = Object.fromEntries(
  Object.entries(MD3LightTheme.fonts).map(([k, v]) => {
    const kel = k === 'titleMedium' || k === 'titleSmall' ? FONT[700] : (KELUARGA[Object.keys(KELUARGA).find((p) => k.startsWith(p)) ?? 'default']);
    return [k, { ...(v as object), fontFamily: kel, fontWeight: 'normal' }];
  }),
) as unknown as MD3Theme['fonts'];

function temaPaper(w: Warna, gelap: boolean): MD3Theme {
  const dasar = gelap ? MD3DarkTheme : MD3LightTheme;
  return {
    ...dasar,
    dark: gelap,
    roundness: 4,
    fonts,
    colors: {
      ...dasar.colors,
      primary: w.primer,
      onPrimary: w.onPrimer,
      primaryContainer: w.wadah,
      onPrimaryContainer: w.onWadah,
      secondary: w.primer,
      onSecondary: w.onPrimer,
      secondaryContainer: w.wadah,
      onSecondaryContainer: w.onWadah,
      tertiary: w.koral,
      onTertiary: w.onKoral,
      background: w.meja,
      onBackground: w.tinta,
      surface: w.kertas,
      onSurface: w.tinta,
      surfaceVariant: w.layar,
      onSurfaceVariant: w.tinta2,
      outline: w.outline,
      outlineVariant: w.garis,
      error: w.merah,
      onError: gelap ? '#601410' : '#FFFFFF',
      errorContainer: w.merahTipis,
      surfaceDisabled: w.nonaktif,
      onSurfaceDisabled: w.nonaktifTeks,
      backdrop: 'rgba(15,31,61,0.36)',
      inverseSurface: w.snackbar,
      inverseOnSurface: gelap ? '#111827' : '#E9ECF1',
      inversePrimary: gelap ? '#1C3968' : '#B7C8E9',
      elevation: {
        level0: 'transparent',
        level1: w.kertas,
        level2: w.kertas,
        level3: w.kertas,
        level4: w.kertas,
        level5: w.kertas,
      },
    },
  };
}

export type PilihanTema = 'sistem' | 'terang' | 'gelap';
const KUNCI = 'fc.tema';

type NilaiTema = { w: Warna; gelap: boolean; paper: MD3Theme; pilihan: PilihanTema; aturPilihan: (p: PilihanTema) => void };
const KonteksTema = createContext<NilaiTema | null>(null);

export function PenyediaTema({ children }: { children: (paper: MD3Theme) => ReactNode }) {
  const sistem = useColorScheme();
  const [pilihan, setPilihan] = useState<PilihanTema>('sistem');
  useEffect(() => {
    SecureStore.getItemAsync(KUNCI).then((v) => v && setPilihan(v as PilihanTema));
  }, []);
  const gelap = pilihan === 'sistem' ? sistem === 'dark' : pilihan === 'gelap';
  const nilai = useMemo<NilaiTema>(() => {
    const w = gelap ? GELAP : TERANG;
    return {
      w,
      gelap,
      paper: temaPaper(w, gelap),
      pilihan,
      aturPilihan: (p) => {
        setPilihan(p);
        SecureStore.setItemAsync(KUNCI, p);
      },
    };
  }, [gelap, pilihan]);
  return <KonteksTema.Provider value={nilai}>{children(nilai.paper)}</KonteksTema.Provider>;
}

export function useTema() {
  const t = useContext(KonteksTema);
  if (!t) throw new Error('useTema di luar PenyediaTema');
  return t;
}
export const useWarna = () => useTema().w;
