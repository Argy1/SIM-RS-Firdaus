/**
 * Penghubung ke API Firdaus Care. Menyimpan token di localStorage, menyegarkan
 * access token otomatis sekali bila kedaluwarsa, dan mengubah galat API menjadi
 * GalatApi dengan pesan berbahasa Indonesia dari server.
 */
export const DASAR = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000/api';
const KUNCI_SESI = 'fc.sesi';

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

export function ambilSesi(): Sesi | null {
  if (typeof window === 'undefined') return null;
  try {
    return JSON.parse(localStorage.getItem(KUNCI_SESI) ?? 'null');
  } catch {
    return null;
  }
}

export function simpanSesi(s: Sesi | null) {
  if (s) localStorage.setItem(KUNCI_SESI, JSON.stringify(s));
  else localStorage.removeItem(KUNCI_SESI);
  window.dispatchEvent(new Event('fc-sesi'));
}

let segarkanBerjalan: Promise<boolean> | null = null;

async function segarkanToken(): Promise<boolean> {
  const sesi = ambilSesi();
  if (!sesi) return false;
  segarkanBerjalan ??= (async () => {
    try {
      const res = await fetch(`${DASAR}/auth/refresh`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refreshToken: sesi.refreshToken }),
      });
      if (!res.ok) return false;
      const data = await res.json();
      simpanSesi({ ...sesi, accessToken: data.accessToken, refreshToken: data.refreshToken });
      return true;
    } catch {
      return false;
    } finally {
      setTimeout(() => (segarkanBerjalan = null), 0);
    }
  })();
  return segarkanBerjalan;
}

export async function api<T = unknown>(
  jalur: string,
  opsi: { method?: string; body?: unknown; publik?: boolean } = {},
  sudahUlang = false,
): Promise<T> {
  const sesi = ambilSesi();
  let res: Response;
  try {
    res = await fetch(DASAR + jalur, {
      method: opsi.method ?? (opsi.body ? 'POST' : 'GET'),
      headers: {
        'Content-Type': 'application/json',
        'X-Sumber': 'WEB',
        ...(sesi && !opsi.publik ? { Authorization: `Bearer ${sesi.accessToken}` } : {}),
      },
      body: opsi.body === undefined ? undefined : JSON.stringify(opsi.body),
    });
  } catch {
    throw new GalatApi(0, 'JARINGAN', 'Tidak bisa terhubung ke server. Periksa koneksi internet Anda.');
  }

  if (res.status === 401 && sesi && !opsi.publik && !sudahUlang) {
    if (await segarkanToken()) return api<T>(jalur, opsi, true);
    simpanSesi(null);
  }
  if (res.status === 204) return undefined as T;
  const teks = await res.text();
  const data = teks ? JSON.parse(teks) : null;
  if (!res.ok) {
    throw new GalatApi(res.status, data?.kode ?? 'GALAT', data?.pesan ?? 'Terjadi kesalahan. Silakan coba lagi.', data?.detail);
  }
  return data as T;
}

export async function keluar() {
  const sesi = ambilSesi();
  if (sesi) {
    await api('/auth/keluar', { body: { refreshToken: sesi.refreshToken }, publik: true }).catch(() => {});
  }
  simpanSesi(null);
}

/** Unggah berkas (multipart) dengan token sesi; dipakai foto surat pengantar. */
export async function unggah<T = unknown>(jalur: string, form: FormData, sudahUlang = false): Promise<T> {
  const sesi = ambilSesi();
  let res: Response;
  try {
    res = await fetch(DASAR + jalur, { method: 'POST', headers: sesi ? { Authorization: `Bearer ${sesi.accessToken}` } : {}, body: form });
  } catch {
    throw new GalatApi(0, 'JARINGAN', 'Tidak bisa terhubung ke server. Periksa koneksi internet Anda.');
  }
  if (res.status === 401 && sesi && !sudahUlang && (await segarkanToken())) return unggah<T>(jalur, form, true);
  const teks = await res.text();
  const data = teks ? JSON.parse(teks) : null;
  if (!res.ok) throw new GalatApi(res.status, data?.kode ?? 'GALAT', data?.pesan ?? 'Gagal mengunggah berkas.', data?.detail);
  return data as T;
}
