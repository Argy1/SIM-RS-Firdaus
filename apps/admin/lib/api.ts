/**
 * Penghubung admin ke API Firdaus Care. Sesi petugas disimpan terpisah dari sesi
 * pasien (kunci "fc.petugas") sehingga web pasien & admin bisa dibuka di satu browser.
 */
export const DASAR_API = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000/api';
const KUNCI_SESI = 'fc.petugas';

export type Peran = 'SUPERADMIN' | 'ADMISI' | 'PERAWAT_POLI' | 'PETUGAS_PENUNJANG' | 'DOKTER_PENUNJANG' | 'MANAJEMEN' | 'IT';
export type SesiPetugas = {
  accessToken: string;
  refreshToken: string;
  petugas: { sub: string; username: string; nama: string; peran: Peran; poliId: string | null };
};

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

export function ambilSesi(): SesiPetugas | null {
  if (typeof window === 'undefined') return null;
  try {
    return JSON.parse(localStorage.getItem(KUNCI_SESI) ?? 'null');
  } catch {
    return null;
  }
}

export function simpanSesi(s: SesiPetugas | null) {
  if (s) localStorage.setItem(KUNCI_SESI, JSON.stringify(s));
  else localStorage.removeItem(KUNCI_SESI);
  window.dispatchEvent(new Event('fc-petugas'));
}

let segarkanBerjalan: Promise<boolean> | null = null;

async function segarkanToken(): Promise<boolean> {
  const sesi = ambilSesi();
  if (!sesi) return false;
  segarkanBerjalan ??= (async () => {
    try {
      const res = await fetch(`${DASAR_API}/auth/refresh`, {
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
    res = await fetch(DASAR_API + jalur, {
      method: opsi.method ?? (opsi.body !== undefined ? 'POST' : 'GET'),
      headers: {
        'Content-Type': 'application/json',
        ...(sesi && !opsi.publik ? { Authorization: `Bearer ${sesi.accessToken}` } : {}),
      },
      body: opsi.body === undefined ? undefined : JSON.stringify(opsi.body),
    });
  } catch {
    throw new GalatApi(0, 'JARINGAN', 'Tidak bisa terhubung ke server. Periksa jaringan rumah sakit.');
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
  if (sesi) await api('/auth/keluar', { body: { refreshToken: sesi.refreshToken }, publik: true }).catch(() => {});
  simpanSesi(null);
}

/** Pesan galat yang aman ditampilkan. */
export const pesanGalat = (e: unknown) => (e instanceof GalatApi ? e.message : 'Terjadi kesalahan. Silakan coba lagi.');

/** Unggah multipart (PDF hasil) dengan token petugas. */
export async function unggah<T = unknown>(jalur: string, form: FormData, sudahUlang = false): Promise<T> {
  const sesi = ambilSesi();
  let res: Response;
  try {
    res = await fetch(DASAR_API + jalur, { method: 'POST', headers: sesi ? { Authorization: `Bearer ${sesi.accessToken}` } : {}, body: form });
  } catch {
    throw new GalatApi(0, 'JARINGAN', 'Tidak bisa terhubung ke server. Periksa jaringan rumah sakit.');
  }
  if (res.status === 401 && sesi && !sudahUlang && (await segarkanToken())) return unggah<T>(jalur, form, true);
  const teks = await res.text();
  const data = teks ? JSON.parse(teks) : null;
  if (!res.ok) throw new GalatApi(res.status, data?.kode ?? 'GALAT', data?.pesan ?? 'Gagal mengunggah berkas.', data?.detail);
  return data as T;
}

/** Unduh berkas (mis. CSV laporan) dengan token petugas, lalu simpan lewat browser. */
export async function unduhBerkas(jalur: string, namaCadangan: string, sudahUlang = false): Promise<void> {
  const sesi = ambilSesi();
  let res: Response;
  try {
    res = await fetch(DASAR_API + jalur, { headers: sesi ? { Authorization: `Bearer ${sesi.accessToken}` } : {} });
  } catch {
    throw new GalatApi(0, 'JARINGAN', 'Tidak bisa terhubung ke server. Periksa jaringan rumah sakit.');
  }
  if (res.status === 401 && sesi && !sudahUlang && (await segarkanToken())) return unduhBerkas(jalur, namaCadangan, true);
  if (!res.ok) throw new GalatApi(res.status, 'GALAT', 'Berkas gagal diunduh. Silakan coba lagi.');
  const nama = /filename="([^"]+)"/.exec(res.headers.get('Content-Disposition') ?? '')?.[1] ?? namaCadangan;
  const url = URL.createObjectURL(await res.blob());
  const a = document.createElement('a');
  a.href = url;
  a.download = nama;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
