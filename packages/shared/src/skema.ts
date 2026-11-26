/**
 * Skema validasi (Zod) untuk request API. Dipakai bersama oleh API, web, dan app
 * agar aturan isian formulir sama persis di semua tempat.
 */
import { z } from 'zod';

/** Ubah 08xx / +628xx / 628xx menjadi bentuk baku "08xx". */
export function normalisasiNoHp(noHp: string): string {
  const angka = noHp.replace(/[^\d+]/g, '');
  if (angka.startsWith('+62')) return '0' + angka.slice(3);
  if (angka.startsWith('62')) return '0' + angka.slice(2);
  return angka;
}

export const noHpSkema = z
  .string({ error: 'Nomor HP wajib diisi' })
  .transform(normalisasiNoHp)
  .pipe(z.string().regex(/^08\d{8,11}$/, 'Nomor HP tidak valid. Contoh: 081234567890'));

export const tanggalSkema = z.iso.date({ error: 'Format tanggal harus YYYY-MM-DD' });

export const nikSkema = z.string().regex(/^\d{16}$/, 'NIK harus 16 digit angka');

export const HUBUNGAN = ['DIRI_SENDIRI', 'ANAK', 'ORANG_TUA', 'PASANGAN', 'LAINNYA'] as const;
export type Hubungan = (typeof HUBUNGAN)[number];

export const LABEL_HUBUNGAN: Record<Hubungan, string> = {
  DIRI_SENDIRI: 'Diri sendiri',
  ANAK: 'Anak',
  ORANG_TUA: 'Orang tua',
  PASANGAN: 'Suami/istri',
  LAINNYA: 'Lainnya',
};

// ── Auth ──

export const MintaOtpSkema = z.object({ noHp: noHpSkema });
export type MintaOtp = z.infer<typeof MintaOtpSkema>;

export const VerifikasiOtpSkema = z.object({
  noHp: noHpSkema,
  kode: z.string().regex(/^\d{6}$/, 'Kode OTP 6 digit angka'),
  perangkat: z.string().max(100).optional(),
});
export type VerifikasiOtp = z.infer<typeof VerifikasiOtpSkema>;

export const MasukPetugasSkema = z.object({
  username: z.string().trim().min(1, 'Username wajib diisi').max(50),
  kataSandi: z.string().min(1, 'Kata sandi wajib diisi').max(200),
});
export type MasukPetugas = z.infer<typeof MasukPetugasSkema>;

export const RefreshSkema = z.object({ refreshToken: z.string().min(20) });
export type Refresh = z.infer<typeof RefreshSkema>;

// ── Akun & pasien ──

export const UbahAkunSkema = z.object({
  nama: z.string().trim().min(2).max(100).optional(),
  email: z.email('Email tidak valid').optional(),
  pushToken: z.string().max(300).optional(),
});
export type UbahAkun = z.infer<typeof UbahAkunSkema>;

export const PersetujuanSkema = z.object({ versi: z.string().min(1).max(20) });

export const HubungkanPasienSkema = z.object({
  metode: z.enum(['NIK', 'NO_RM', 'NO_BPJS']),
  nomor: z.string().trim().min(4).max(20),
  tglLahir: tanggalSkema,
  hubungan: z.enum(HUBUNGAN),
});
export type HubungkanPasien = z.infer<typeof HubungkanPasienSkema>;

export const PasienBaruSkema = z.object({
  nama: z.string().trim().min(2, 'Nama minimal 2 huruf').max(100),
  nik: nikSkema,
  noBpjs: z.string().regex(/^\d{13}$/, 'Nomor BPJS 13 digit').optional(),
  tempatLahir: z.string().trim().max(60).optional(),
  tglLahir: tanggalSkema,
  jenisKelamin: z.enum(['L', 'P']),
  alamat: z.string().trim().min(5).max(250),
  noHp: noHpSkema.optional(),
  email: z.email().optional(),
  hubungan: z.enum(HUBUNGAN),
});
export type PasienBaru = z.infer<typeof PasienBaruSkema>;

// ── Booking ──

export const BuatBookingPoliSkema = z.object({
  pasienId: z.uuid('Pasien tidak valid'),
  sesiId: z.uuid('Jadwal tidak valid'),
  /** Kode penjamin, mis. UMUM, BPJS, AXA. */
  penjamin: z.string().min(2).max(40),
  noRujukan: z.string().trim().max(30).optional(),
  noPolis: z.string().trim().max(40).optional(),
  keluhan: z.string().trim().max(500).optional(),
});
export type BuatBookingPoli = z.infer<typeof BuatBookingPoliSkema>;

export const BatalBookingSkema = z.object({
  alasan: z.string().trim().min(3, 'Tuliskan alasan pembatalan').max(200),
});
export type BatalBooking = z.infer<typeof BatalBookingSkema>;

export const UbahJadwalSkema = z.object({ sesiId: z.uuid('Jadwal tidak valid') });
export type UbahJadwal = z.infer<typeof UbahJadwalSkema>;

export const KetersediaanSkema = z.object({
  poli: z.string().min(2).max(5),
  dokterId: z.uuid().optional(),
  dari: tanggalSkema.optional(),
  sampai: tanggalSkema.optional(),
  penjamin: z.string().max(40).optional(),
});
export type Ketersediaan = z.infer<typeof KetersediaanSkema>;

// ── Penunjang (T4) ──

export const BuatBookingPenunjangSkema = z
  .object({
    pasienId: z.uuid('Pasien tidak valid'),
    /** Kode unit, mis. LAB, RAD-USG, RAD-CT, MCU. */
    unit: z.string().min(2).max(20),
    slotId: z.uuid('Jadwal tidak valid'),
    /** Kode layanan yang dipilih (lab/radiologi). Kosong untuk MCU. */
    layanan: z.array(z.string().min(2).max(30)).max(20).default([]),
    /** Kode paket MCU. */
    paketMcu: z.string().min(2).max(30).optional(),
    penjamin: z.string().min(2).max(40).default('UMUM'),
    /** Pengantar: order dokter Firdaus atau foto surat dari luar. */
    orderId: z.uuid().optional(),
    dokumenPengantarId: z.uuid().optional(),
    dokterPengirim: z.string().trim().max(80).optional(),
    keluhan: z.string().trim().max(500).optional(),
  })
  .refine((d) => d.layanan.length > 0 || d.paketMcu, { message: 'Pilih minimal satu pemeriksaan', path: ['layanan'] });
export type BuatBookingPenunjang = z.infer<typeof BuatBookingPenunjangSkema>;

export const METODE_BAYAR_ONLINE = ['QRIS', 'VA_BCA', 'VA_MANDIRI', 'VA_BNI', 'VA_BRI'] as const;
export const BayarSkema = z.object({ metode: z.enum(METODE_BAYAR_ONLINE) });
export type Bayar = z.infer<typeof BayarSkema>;

export const PilihSlotSkema = z.object({ slotId: z.uuid('Jadwal tidak valid'), alasan: z.string().trim().max(200).optional() });
export type PilihSlot = z.infer<typeof PilihSlotSkema>;

/** Satu baris nilai hasil lab/MCU. */
export const NilaiHasilSkema = z.object({
  nama: z.string().trim().min(1).max(80),
  hasil: z.string().trim().min(1).max(40),
  satuan: z.string().trim().max(20).optional(),
  rujukan: z.string().trim().max(40).optional(),
  tanda: z.enum(['TINGGI', 'RENDAH']).nullable().optional(),
});
export type NilaiHasil = z.infer<typeof NilaiHasilSkema>;

/** Data teks yang menyertai unggahan PDF hasil (multipart). */
export const UnggahHasilSkema = z.object({
  judul: z.string().trim().min(3).max(120).optional(),
  kesan: z.string().trim().max(1000).optional(),
  /** JSON array NilaiHasil (dikirim sebagai teks di multipart). */
  nilai: z.string().max(10000).optional(),
  validatorId: z.uuid('Pilih dokter yang memvalidasi'),
});
export type UnggahHasil = z.infer<typeof UnggahHasilSkema>;

export const ValidasiHasilSkema = z.object({ catatanDokter: z.string().trim().max(500).optional() });
export type ValidasiHasil = z.infer<typeof ValidasiHasilSkema>;

export const KembalikanHasilSkema = z.object({ alasan: z.string().trim().min(3, 'Tuliskan yang perlu diperbaiki').max(300) });
export type KembalikanHasil = z.infer<typeof KembalikanHasilSkema>;

/** Nama cap ke-2 jejak hasil per jenis unit (docs/desain/usulan-desain-t4.html). */
export const LABEL_CAP_DIPERIKSA: Record<'LAB' | 'RADIOLOGI' | 'MCU' | 'HD' | 'REHAB', string> = {
  LAB: 'Sampel diambil',
  RADIOLOGI: 'Foto diambil',
  MCU: 'Pemeriksaan selesai',
  HD: 'Tindakan selesai',
  REHAB: 'Terapi selesai',
};
