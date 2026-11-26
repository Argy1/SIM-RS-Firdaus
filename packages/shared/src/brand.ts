/** Identitas aplikasi dan rumah sakit. Satu sumber untuk semua aplikasi. */
export const APP = {
  nama: 'Firdaus Care',
  versi: '0.1.0',
  modeDemo: true,
} as const;

export const RUMAH_SAKIT = {
  nama: 'Firdaus Hospital',
  badanUsaha: 'PT Prisindo Mitra Utama',
  alamat: 'Jl. Siak Blok J5/14, Kel. Sukapura, Kec. Cilincing, Jakarta Utara',
  telepon: '(021) 4407322',
  customerCare: '0851-2601-6909',
  igdSpgdt: '0881-0248-10345',
  email: 'care@firdaushospital.com',
  website: 'https://rsfirdaus.com',
  zonaWaktu: 'Asia/Jakarta',
} as const;

/** Warna identitas RS (diambil dari rsfirdaus.com). */
export const WARNA = {
  navy: '#1C3968',
  koral: '#F37A74',
  putih: '#FFFFFF',
} as const;
