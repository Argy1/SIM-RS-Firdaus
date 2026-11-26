/**
 * Kontrak (interface) setiap integrasi luar. Implementasi "simulasi" dipakai untuk demo;
 * setelah ACC, implementasi "asli" ditambahkan tanpa mengubah modul lain.
 * Bentuk data mengikuti istilah BPJS/SIMRS supaya mudah dipetakan ke API aslinya.
 */
import type { JenisKelamin, JenisRujukan, StatusPesertaBpjs } from '../generated/prisma/client';

export const SIMRS = Symbol('SIMRS');
export const VCLAIM = Symbol('VCLAIM');
export const ANTREAN_BPJS = Symbol('ANTREAN_BPJS');
export const SATUSEHAT = Symbol('SATUSEHAT');
export const PAYMENT = Symbol('PAYMENT');
export const NOTIFIKASI = Symbol('NOTIFIKASI');

// ── SIMRS ──

export type PasienSimrs = {
  noRm: string;
  nik: string | null;
  noBpjs: string | null;
  nama: string;
  tempatLahir: string | null;
  tglLahir: Date;
  jenisKelamin: JenisKelamin;
  alamat: string | null;
  noHp: string | null;
  golonganDarah: string | null;
};

export interface SimrsAdapter {
  /** Cari pasien lama berdasarkan NIK / No. RM / No. BPJS + tanggal lahir. */
  cariPasien(q: { metode: 'NIK' | 'NO_RM' | 'NO_BPJS'; nomor: string; tglLahir: Date }): Promise<PasienSimrs[]>;
  /** Daftarkan pasien baru ke SIMRS, kembalikan No. RM baru. */
  daftarkanPasien(p: Omit<PasienSimrs, 'noRm'>): Promise<{ noRm: string }>;
}

// ── BPJS VClaim ──

export type PesertaBpjs = {
  noKartu: string;
  nik: string;
  nama: string;
  tglLahir: Date;
  status: StatusPesertaBpjs;
  keteranganStatus: string | null;
  kelas: number;
  jenisPeserta: string;
  faskesTk1: string;
};

export type RujukanBpjs = {
  noRujukan: string;
  noKartu: string;
  jenis: JenisRujukan;
  tglRujukan: Date;
  tglRencana: Date | null;
  poliTujuan: string;
  diagnosaKode: string;
  diagnosaNama: string;
  asalFaskes: string;
};

export interface VclaimAdapter {
  cekPeserta(noKartu: string): Promise<PesertaBpjs | null>;
  daftarRujukan(noKartu: string): Promise<RujukanBpjs[]>;
  cariRujukan(noRujukan: string): Promise<RujukanBpjs | null>;
  buatSep(p: { noKartu: string; noRujukan: string | null; tanggal: Date; poli: string; kodeBooking: string }): Promise<{ noSep: string }>;
}

// ── Antrean BPJS (Mobile JKN) ──

export interface AntreanBpjsAdapter {
  tambahAntrean(p: {
    kodeBooking: string;
    noKartu: string;
    nik: string | null;
    noHp: string | null;
    kodePoli: string;
    namaPoli: string;
    namaDokter: string;
    tanggal: Date;
    jamPraktik: string;
    nomorAntrean: string;
    angkaAntrean: number;
    estimasiDilayani: Date;
    sisaKuotaJkn: number;
    kuotaJkn: number;
    sisaKuotaNonJkn: number;
    kuotaNonJkn: number;
  }): Promise<void>;
  updateWaktu(p: { kodeBooking: string; taskId: number; waktu: Date }): Promise<void>;
  batal(p: { kodeBooking: string; keterangan: string }): Promise<void>;
}

// ── SATUSEHAT ──

export interface SatusehatAdapter {
  kirimKunjungan(p: { kodeBooking: string; nik: string | null; namaPasien: string; namaDokter: string; mulai: Date; selesai: Date }): Promise<{ encounterId: string }>;
}

// ── Pembayaran ──

export type MetodeBayarAdapter = 'QRIS' | 'VA_BCA' | 'VA_MANDIRI' | 'VA_BNI' | 'VA_BRI';

export interface PaymentAdapter {
  buatTagihan(p: { kodeBooking: string; jumlah: number; metode: MetodeBayarAdapter; kedaluwarsa: Date; nama: string }): Promise<{ referensi: string; kodeBayar: string }>;
  cekStatus(referensi: string): Promise<'MENUNGGU' | 'BERHASIL' | 'GAGAL' | 'KEDALUWARSA'>;
  refund(referensi: string, jumlah: number): Promise<void>;
}

// ── Notifikasi ──

export interface NotifikasiAdapter {
  kirimWa(p: { tujuan: string; isi: string }): Promise<{ idPesan: string }>;
  kirimPush(p: { pushToken: string | null; judul: string; isi: string }): Promise<{ idPesan: string }>;
}
