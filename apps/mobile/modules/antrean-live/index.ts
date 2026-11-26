import { Platform } from 'react-native';
import { requireOptionalNativeModule } from 'expo';

/** Isi notifikasi antrean yang menempel di layar kunci. */
export type DataAntreanLive = {
  kode: string;
  judul: string;
  isi: string;
  kiri: string;
  kanan: string;
  /** Jumlah segmen terisi (nomor yang sudah dipanggil). */
  terisi: number;
  /** Jumlah segmen total (sampai nomor pasien). */
  total: number;
  nomorAnda: string;
  giliran: boolean;
  selesai?: boolean;
};

export type PesanPush = { saluran: string; judul: string; isi: string; url: string; aksi: { label: string; url: string }[] };

type Modul = {
  pesan(d: PesanPush): void;
  mulai(d: DataAntreanLive): void;
  perbarui(d: DataAntreanLive): void;
  selesai(d: DataAntreanLive): void;
  hentikan(): void;
};

const asli = Platform.OS === 'android' ? requireOptionalNativeModule<Modul>('AntreanLive') : null;

/** Di Expo Go / web modul tidak ada; semua fungsi jadi no-op. */
export const AntreanLive: Modul = asli ?? { pesan() {}, mulai() {}, perbarui() {}, selesai() {}, hentikan() {} };
export const antreanLiveTersedia = asli != null;
