/**
 * Penghubung ke API Firdaus Care (sama perilakunya dengan web pasien): token di
 * SecureStore, access token disegarkan sekali bila kedaluwarsa, galat API menjadi
 * GalatApi dengan pesan berbahasa Indonesia dari server.
 *
 * Alamat server bisa diganti dari layar Masuk ("Server demo") karena di HP asli
 * API berjalan di laptop presentasi (mis. http://192.168.1.10:4000/api).
 */
import * as SecureStore from 'expo-secure-store';

const KUNCI_SESI = 'fc.sesi';
const KUNCI_SERVER = 'fc.server';
/** Emulator Android melihat laptop sebagai 10.0.2.2. */
export const SERVER_BAWAAN = process.env.EXPO_PUBLIC_API_URL ?? 'http://10.0.2.2:4000/api';

export type Sesi = { accessToken: string; refreshToken: string; akunId: string; noHp: string };

export class GalatApi extends Error {
  constructor(
    public status: number,
    public kode: string,
    pesan: string,
    public detail?: Record<string, unknown>,
  ) {
    super(pesan);
  }
}

let sesi: Sesi | null = null;
let dasar = SERVER_BAWAAN;
const pendengar = new Set<(s: Sesi | null) => void>();

/** Dipanggil sekali saat aplikasi dibuka, sebelum layar pertama tampil. */
export async function muatPenyimpanan() {
  try {
    sesi = JSON.parse((await SecureStore.getItemAsync(KUNCI_SESI)) ?? 'null');
  } catch {
    sesi = null;
  }
  dasar = (await SecureStore.getItemAsync(KUNCI_SERVER)) ?? SERVER_BAWAAN;
}

export const ambilSesi = () => sesi;
export const alamatApi = () => dasar;
export const alamatRealtime = () => dasar.replace(/\/api\/?$/, '') + '/realtime';

export async function aturServer(url: string) {
  dasar = url.trim().replace(/\/$/, '') || SERVER_BAWAAN;
  await SecureStore.setItemAsync(KUNCI_SERVER, dasar);
}

export async function simpanSesi(s: Sesi | null) {
  sesi = s;
  if (s) await SecureStore.setItemAsync(KUNCI_SESI, JSON.stringify(s));
  else await SecureStore.deleteItemAsync(KUNCI_SESI);
  pendengar.forEach((f) => f(s));
}

export function dengarSesi(f: (s: Sesi | null) => void) {
  pendengar.add(f);
  return () => void pendengar.delete(f);
}

let segarkanBerjalan: Promise<boolean> | null = null;

async function segarkanToken(): Promise<boolean> {
  const s = sesi;
  if (!s) return false;
  segarkanBerjalan ??= (async () => {
    try {
      const res = await fetch(`${dasar}/auth/refresh`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refreshToken: s.refreshToken }),
      });
      if (!res.ok) return false;
      const data = await res.json();
      await simpanSesi({ ...s, accessToken: data.accessToken, refreshToken: data.refreshToken });
      return true;
    } catch {
      return false;
    } finally {
      setTimeout(() => (segarkanBerjalan = null), 0);
    }
  })();
  return segarkanBerjalan;
}

const GALAT_JARINGAN = 'Tidak bisa terhubung ke server. Periksa koneksi internet Anda.';

export async function api<T = unknown>(
  jalur: string,
  opsi: { method?: string; body?: unknown; publik?: boolean } = {},
  sudahUlang = false,
): Promise<T> {
  const s = sesi;
  let res: Response;
  try {
    res = await fetch(dasar + jalur, {
      method: opsi.method ?? (opsi.body ? 'POST' : 'GET'),
      headers: {
        'Content-Type': 'application/json',
        'X-Sumber': 'APP',
        ...(s && !opsi.publik ? { Authorization: `Bearer ${s.accessToken}` } : {}),
      },
      body: opsi.body === undefined ? undefined : JSON.stringify(opsi.body),
    });
  } catch {
    throw new GalatApi(0, 'JARINGAN', GALAT_JARINGAN);
  }

  if (res.status === 401 && s && !opsi.publik && !sudahUlang) {
    if (await segarkanToken()) return api<T>(jalur, opsi, true);
    await simpanSesi(null);
  }
  if (res.status === 204) return undefined as T;
  const teks = await res.text();
  let data: any = null;
  try {
    data = teks ? JSON.parse(teks) : null;
  } catch {
    data = null;
  }
  if (!res.ok) {
    throw new GalatApi(res.status, data?.kode ?? 'GALAT', data?.pesan ?? 'Terjadi kesalahan. Silakan coba lagi.', data?.detail);
  }
  return data as T;
}

export async function keluar() {
  const s = sesi;
  if (s) await api('/auth/keluar', { body: { refreshToken: s.refreshToken }, publik: true }).catch(() => {});
  await simpanSesi(null);
}

/** Unggah berkas (multipart), dipakai foto surat pengantar. */
export async function unggah<T = unknown>(
  jalur: string,
  berkas: { uri: string; name: string; type: string },
  field: Record<string, string> = {},
  sudahUlang = false,
): Promise<T> {
  const s = sesi;
  const form = new FormData();
  Object.entries(field).forEach(([k, v]) => form.append(k, v));
  form.append('berkas', berkas as unknown as Blob);
  let res: Response;
  try {
    res = await fetch(dasar + jalur, { method: 'POST', headers: s ? { Authorization: `Bearer ${s.accessToken}` } : {}, body: form });
  } catch {
    throw new GalatApi(0, 'JARINGAN', GALAT_JARINGAN);
  }
  if (res.status === 401 && s && !sudahUlang && (await segarkanToken())) return unggah<T>(jalur, berkas, field, true);
  const teks = await res.text();
  const data = teks ? JSON.parse(teks) : null;
  if (!res.ok) throw new GalatApi(res.status, data?.kode ?? 'GALAT', data?.pesan ?? 'Gagal mengunggah berkas.', data?.detail);
  return data as T;
}

export const pesanGalat = (e: unknown, cadangan = 'Terjadi kesalahan. Silakan coba lagi.') =>
  e instanceof GalatApi ? e.message : cadangan;
