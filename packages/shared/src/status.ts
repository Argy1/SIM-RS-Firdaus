/**
 * Status dan jenis yang dipakai bersama.
 * Nilainya harus sama persis dengan enum di apps/api/prisma/schema.prisma.
 */

export const STATUS_BOOKING = [
  'MENUNGGU_BAYAR',
  'TERJADWAL',
  'CHECK_IN',
  'DIPANGGIL',
  'DILAYANI',
  'SELESAI',
  'DIBATALKAN',
  'TIDAK_HADIR',
  'KEDALUWARSA',
] as const;
export type StatusBooking = (typeof STATUS_BOOKING)[number];

export const LABEL_STATUS_BOOKING: Record<StatusBooking, string> = {
  MENUNGGU_BAYAR: 'Menunggu pembayaran',
  TERJADWAL: 'Terjadwal',
  CHECK_IN: 'Sudah check-in',
  DIPANGGIL: 'Dipanggil',
  DILAYANI: 'Sedang dilayani',
  SELESAI: 'Selesai',
  DIBATALKAN: 'Dibatalkan',
  TIDAK_HADIR: 'Tidak hadir',
  KEDALUWARSA: 'Kedaluwarsa',
};

/** Status akhir: booking tidak bisa berubah lagi. */
export const STATUS_BOOKING_AKHIR: readonly StatusBooking[] = [
  'SELESAI',
  'DIBATALKAN',
  'TIDAK_HADIR',
  'KEDALUWARSA',
];

/** Perpindahan status yang diizinkan (lihat docs/03-aturan-bisnis.md). */
export const TRANSISI_BOOKING: Record<StatusBooking, readonly StatusBooking[]> = {
  MENUNGGU_BAYAR: ['TERJADWAL', 'DIBATALKAN', 'KEDALUWARSA'],
  TERJADWAL: ['CHECK_IN', 'DIBATALKAN', 'TIDAK_HADIR'],
  CHECK_IN: ['DIPANGGIL', 'DIBATALKAN', 'TIDAK_HADIR'],
  DIPANGGIL: ['DILAYANI', 'CHECK_IN', 'TIDAK_HADIR'],
  DILAYANI: ['SELESAI'],
  SELESAI: [],
  DIBATALKAN: [],
  TIDAK_HADIR: [],
  KEDALUWARSA: [],
};

export function bolehPindahStatus(dari: StatusBooking, ke: StatusBooking): boolean {
  return TRANSISI_BOOKING[dari].includes(ke);
}

export const JENIS_BOOKING = ['POLI', 'LAB', 'RADIOLOGI', 'HD', 'MCU', 'REHAB'] as const;
export type JenisBooking = (typeof JENIS_BOOKING)[number];

export const LABEL_JENIS_BOOKING: Record<JenisBooking, string> = {
  POLI: 'Poliklinik',
  LAB: 'Laboratorium',
  RADIOLOGI: 'Radiologi & CT Scan',
  HD: 'Hemodialisa',
  MCU: 'Medical Check Up',
  REHAB: 'Rehabilitasi Medik',
};

export const JENIS_KLINIK = ['REGULER', 'EKSEKUTIF', 'SUNDAY'] as const;
export type JenisKlinik = (typeof JENIS_KLINIK)[number];

export const LABEL_JENIS_KLINIK: Record<JenisKlinik, string> = {
  REGULER: 'Reguler',
  EKSEKUTIF: 'Poli Eksekutif',
  SUNDAY: 'Sunday Clinic',
};

export const JENIS_PENJAMIN = ['UMUM', 'BPJS', 'ASURANSI', 'PERUSAHAAN'] as const;
export type JenisPenjamin = (typeof JENIS_PENJAMIN)[number];

/**
 * Task ID Antrean BPJS (Mobile JKN) yang dikirim saat status berubah.
 * 1–3 = admisi, 4–5 = poli, 6–7 = farmasi, 99 = batal.
 */
export const TASK_ID_BPJS = {
  MULAI_TUNGGU_ADMISI: 1,
  MULAI_LAYAN_ADMISI: 2,
  MULAI_TUNGGU_POLI: 3,
  MULAI_LAYAN_POLI: 4,
  SELESAI_LAYAN_POLI: 5,
  MULAI_TUNGGU_FARMASI: 6,
  SELESAI_FARMASI: 7,
  BATAL: 99,
} as const;

/** Task ID yang otomatis dikirim ketika booking pindah ke status tertentu. */
export const TASK_ID_PER_STATUS: Partial<Record<StatusBooking, number>> = {
  CHECK_IN: TASK_ID_BPJS.MULAI_TUNGGU_POLI,
  DILAYANI: TASK_ID_BPJS.MULAI_LAYAN_POLI,
  SELESAI: TASK_ID_BPJS.SELESAI_LAYAN_POLI,
  DIBATALKAN: TASK_ID_BPJS.BATAL,
};
