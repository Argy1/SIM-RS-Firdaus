/** Daftar adapter integrasi dan mode yang sedang aktif (dibaca dari .env). */
export const DAFTAR_ADAPTER = [
  { kunci: 'SIMRS_ADAPTER', nama: 'SIMRS', keterangan: 'Data pasien, nomor rekam medis, kunjungan' },
  { kunci: 'VCLAIM_ADAPTER', nama: 'BPJS VClaim', keterangan: 'Cek kepesertaan, rujukan, SEP' },
  { kunci: 'ANTREAN_BPJS_ADAPTER', nama: 'Antrean BPJS (Mobile JKN)', keterangan: 'Kirim antrean & task ID' },
  { kunci: 'SATUSEHAT_ADAPTER', nama: 'SATUSEHAT', keterangan: 'Kirim data kunjungan ke Kemenkes' },
  { kunci: 'PAYMENT_ADAPTER', nama: 'Payment gateway', keterangan: 'QRIS & virtual account' },
  { kunci: 'NOTIFIKASI_ADAPTER', nama: 'WhatsApp & push', keterangan: 'Pesan ke pasien' },
] as const;

export type ModeAdapter = 'simulasi' | 'asli';

export function modeAdapter(kunci: string): ModeAdapter {
  return process.env[kunci] === 'asli' ? 'asli' : 'simulasi';
}
