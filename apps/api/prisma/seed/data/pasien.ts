/**
 * Data pasien, peserta BPJS, dan rujukan — SEMUA FIKTIF untuk demo.
 * NIK, nomor BPJS, nomor RM, dan nomor HP tidak milik siapa pun.
 * Setiap pasien punya peran di skenario demo (docs/08 §2).
 */

export type PasienSimrsSeed = {
  noRm: string;
  nik: string;
  noBpjs?: string;
  nama: string;
  tempatLahir: string;
  tglLahir: string;
  jenisKelamin: 'L' | 'P';
  alamat: string;
  noHp?: string;
  golonganDarah?: string;
  /** Peran di skenario demo. */
  peran: string;
};

/** Master pasien di SIMRS (simulasi). */
export const PASIEN_SIMRS: PasienSimrsSeed[] = [
  {
    noRm: '102345',
    nik: '3172011503800001',
    noBpjs: '0001234560011',
    nama: 'Budi Santoso',
    tempatLahir: 'Jakarta',
    tglLahir: '1980-03-15',
    jenisKelamin: 'L',
    alamat: 'Jl. Sukapura Raya No. 21, Cilincing, Jakarta Utara',
    noHp: '081200000001',
    golonganDarah: 'O',
    peran: 'Pemilik akun demo; peserta BPJS aktif dengan rujukan ke Poli Penyakit Dalam',
  },
  {
    noRm: '102346',
    nik: '3172015207830002',
    noBpjs: '0001234560012',
    nama: 'Siti Rahmawati',
    tempatLahir: 'Bekasi',
    tglLahir: '1983-07-12',
    jenisKelamin: 'P',
    alamat: 'Jl. Sukapura Raya No. 21, Cilincing, Jakarta Utara',
    golonganDarah: 'A',
    peran: 'Istri (keluarga di akun demo); peserta BPJS aktif, surat kontrol Poli Obgyn',
  },
  {
    noRm: '102347',
    nik: '3172012010150003',
    noBpjs: '0001234560013',
    nama: 'Rafa Aditya Santoso',
    tempatLahir: 'Jakarta',
    tglLahir: '2015-10-20',
    jenisKelamin: 'L',
    alamat: 'Jl. Sukapura Raya No. 21, Cilincing, Jakarta Utara',
    golonganDarah: 'O',
    peran: 'Anak (keluarga di akun demo); kontrol Poli Anak',
  },
  {
    noRm: '098812',
    nik: '3172034408750004',
    noBpjs: '0001234560014',
    nama: 'Dewi Lestari',
    tempatLahir: 'Bogor',
    tglLahir: '1975-08-04',
    jenisKelamin: 'P',
    alamat: 'Jl. Kelapa Gading Timur No. 8, Jakarta Utara',
    noHp: '081200000002',
    golonganDarah: 'B',
    peran: 'Pasien lama yang belum punya akun — demo "hubungkan pasien lama"',
  },
  {
    noRm: '087731',
    nik: '3172040102680005',
    noBpjs: '0001234560015',
    nama: 'Agus Prasetyo',
    tempatLahir: 'Semarang',
    tglLahir: '1968-02-01',
    jenisKelamin: 'L',
    alamat: 'Jl. Semper Barat No. 14, Cilincing, Jakarta Utara',
    noHp: '081200000003',
    peran: 'Peserta BPJS TIDAK AKTIF — demo kasus gagal + tawaran daftar umum',
  },
  {
    noRm: '076540',
    nik: '3172051709600006',
    noBpjs: '0001234560016',
    nama: 'Hendra Wijaya',
    tempatLahir: 'Medan',
    tglLahir: '1960-09-17',
    jenisKelamin: 'L',
    alamat: 'Jl. Plumpang Semper No. 3, Koja, Jakarta Utara',
    noHp: '081200000004',
    golonganDarah: 'AB',
    peran: 'Pasien hemodialisa rutin (Senin & Kamis shift pagi)',
  },
  {
    noRm: '110025',
    nik: '3172066605900007',
    nama: 'Rina Marlina',
    tempatLahir: 'Jakarta',
    tglLahir: '1990-05-26',
    jenisKelamin: 'P',
    alamat: 'Jl. Tugu Utara No. 45, Koja, Jakarta Utara',
    noHp: '081200000005',
    peran: 'Pasien umum dengan paket fisioterapi 8 sesi (rehab medik)',
  },
  {
    noRm: '110026',
    nik: '3172071111850008',
    nama: 'Rizky Ramadhan',
    tempatLahir: 'Jakarta',
    tglLahir: '1985-11-11',
    jenisKelamin: 'L',
    alamat: 'Jl. Pegangsaan Dua No. 7, Kelapa Gading, Jakarta Utara',
    noHp: '081200000006',
    peran: 'Karyawan, daftar MCU Gold (umum, bayar online)',
  },
  // Dua catatan dengan NIK sama: contoh "kemungkinan pasien ganda" untuk diselesaikan rekam medis.
  {
    noRm: '065501',
    nik: '3172084203550009',
    nama: 'Sri Wahyuni',
    tempatLahir: 'Solo',
    tglLahir: '1955-03-02',
    jenisKelamin: 'P',
    alamat: 'Jl. Kebon Bawang No. 2, Tanjung Priok, Jakarta Utara',
    peran: 'Catatan lama — calon pasien ganda',
  },
  {
    noRm: '112090',
    nik: '3172084203550009',
    nama: 'Sri Wahyuni',
    tempatLahir: 'Surakarta',
    tglLahir: '1955-03-02',
    jenisKelamin: 'P',
    alamat: 'Jl. Kebon Bawang II No. 2, Tanjung Priok, Jakarta Utara',
    peran: 'Catatan baru — calon pasien ganda',
  },
];

export type PesertaBpjsSeed = {
  noKartu: string;
  nik: string;
  nama: string;
  tglLahir: string;
  jenisKelamin: 'L' | 'P';
  status: 'AKTIF' | 'TIDAK_AKTIF';
  keteranganStatus?: string;
  kelas: number;
  jenisPeserta: string;
  faskesTk1: string;
};

export const PESERTA_BPJS: PesertaBpjsSeed[] = [
  { noKartu: '0001234560011', nik: '3172011503800001', nama: 'BUDI SANTOSO', tglLahir: '1980-03-15', jenisKelamin: 'L', status: 'AKTIF', kelas: 1, jenisPeserta: 'PEKERJA PENERIMA UPAH', faskesTk1: 'Puskesmas Kecamatan Cilincing' },
  { noKartu: '0001234560012', nik: '3172015207830002', nama: 'SITI RAHMAWATI', tglLahir: '1983-07-12', jenisKelamin: 'P', status: 'AKTIF', kelas: 1, jenisPeserta: 'PEKERJA PENERIMA UPAH', faskesTk1: 'Puskesmas Kecamatan Cilincing' },
  { noKartu: '0001234560013', nik: '3172012010150003', nama: 'RAFA ADITYA SANTOSO', tglLahir: '2015-10-20', jenisKelamin: 'L', status: 'AKTIF', kelas: 1, jenisPeserta: 'PEKERJA PENERIMA UPAH', faskesTk1: 'Puskesmas Kecamatan Cilincing' },
  { noKartu: '0001234560014', nik: '3172034408750004', nama: 'DEWI LESTARI', tglLahir: '1975-08-04', jenisKelamin: 'P', status: 'AKTIF', kelas: 2, jenisPeserta: 'PEKERJA BUKAN PENERIMA UPAH', faskesTk1: 'Klinik Pratama Sehat Gading' },
  { noKartu: '0001234560015', nik: '3172040102680005', nama: 'AGUS PRASETYO', tglLahir: '1968-02-01', jenisKelamin: 'L', status: 'TIDAK_AKTIF', keteranganStatus: 'Premi menunggak', kelas: 3, jenisPeserta: 'PEKERJA BUKAN PENERIMA UPAH', faskesTk1: 'Puskesmas Kelurahan Semper Barat' },
  { noKartu: '0001234560016', nik: '3172051709600006', nama: 'HENDRA WIJAYA', tglLahir: '1960-09-17', jenisKelamin: 'L', status: 'AKTIF', kelas: 1, jenisPeserta: 'PENSIUNAN', faskesTk1: 'Puskesmas Kecamatan Koja' },
];

export type RujukanSeed = {
  noRujukan: string;
  noKartu: string;
  jenis: 'RUJUKAN_FKTP' | 'RUJUKAN_RS' | 'SURAT_KONTROL';
  /** Hari relatif terhadap tanggal seed dijalankan (negatif = lampau). */
  hariTglRujukan: number;
  hariTglRencana?: number;
  poliTujuan: string;
  diagnosaKode: string;
  diagnosaNama: string;
  asalFaskes: string;
};

export const RUJUKAN: RujukanSeed[] = [
  { noRujukan: '0118B0001126P000101', noKartu: '0001234560011', jenis: 'RUJUKAN_FKTP', hariTglRujukan: -10, poliTujuan: 'PD', diagnosaKode: 'E11.9', diagnosaNama: 'Diabetes melitus tipe 2 tanpa komplikasi', asalFaskes: 'Puskesmas Kecamatan Cilincing' },
  // Rujukan kedaluwarsa (lebih dari 90 hari) untuk contoh validasi.
  { noRujukan: '0118B0000826P000077', noKartu: '0001234560011', jenis: 'RUJUKAN_FKTP', hariTglRujukan: -120, poliTujuan: 'MT', diagnosaKode: 'H52.1', diagnosaNama: 'Miopia', asalFaskes: 'Puskesmas Kecamatan Cilincing' },
  { noRujukan: '0904R0011126K000231', noKartu: '0001234560012', jenis: 'SURAT_KONTROL', hariTglRujukan: -14, hariTglRencana: 3, poliTujuan: 'OG', diagnosaKode: 'O24.4', diagnosaNama: 'Diabetes melitus gestasional', asalFaskes: 'Firdaus Hospital' },
  { noRujukan: '0118B0001126P000145', noKartu: '0001234560013', jenis: 'RUJUKAN_FKTP', hariTglRujukan: -5, poliTujuan: 'AN', diagnosaKode: 'J45.9', diagnosaNama: 'Asma', asalFaskes: 'Puskesmas Kecamatan Cilincing' },
  { noRujukan: '0122B0001126P000310', noKartu: '0001234560014', jenis: 'RUJUKAN_FKTP', hariTglRujukan: -20, poliTujuan: 'JT', diagnosaKode: 'I10', diagnosaNama: 'Hipertensi esensial', asalFaskes: 'Klinik Pratama Sehat Gading' },
  { noRujukan: '0904R0011126K000198', noKartu: '0001234560016', jenis: 'SURAT_KONTROL', hariTglRujukan: -7, hariTglRencana: 4, poliTujuan: 'PD', diagnosaKode: 'N18.5', diagnosaNama: 'Penyakit ginjal kronik stadium 5', asalFaskes: 'Firdaus Hospital' },
];

/** Akun demo: dipakai saat presentasi (login dengan OTP simulasi). */
export const AKUN_DEMO = [
  {
    noHp: '081200000001',
    nama: 'Budi Santoso',
    pasien: [
      { noRm: '102345', hubungan: 'DIRI_SENDIRI' as const },
      { noRm: '102346', hubungan: 'PASANGAN' as const },
      { noRm: '102347', hubungan: 'ANAK' as const },
    ],
  },
  { noHp: '081200000003', nama: 'Agus Prasetyo', pasien: [{ noRm: '087731', hubungan: 'DIRI_SENDIRI' as const }] },
  { noHp: '081200000004', nama: 'Hendra Wijaya', pasien: [{ noRm: '076540', hubungan: 'DIRI_SENDIRI' as const }] },
  { noHp: '081200000005', nama: 'Rina Marlina', pasien: [{ noRm: '110025', hubungan: 'DIRI_SENDIRI' as const }] },
  { noHp: '081200000006', nama: 'Rizky Ramadhan', pasien: [{ noRm: '110026', hubungan: 'DIRI_SENDIRI' as const }] },
];

/** Pasien yang mendaftar sendiri via app dan belum diverifikasi loket (muncul di layar verifikasi admin). */
export const PASIEN_BARU = [
  {
    noHp: '081200000007',
    nama: 'Putri Ayu Lestari',
    nik: '3172096012980010',
    tglLahir: '1998-12-20',
    jenisKelamin: 'P' as const,
    tempatLahir: 'Jakarta',
    alamat: 'Jl. Rorotan No. 11, Cilincing, Jakarta Utara',
  },
];

/** Petugas demo. Kata sandi semua akun demo: lihat KATA_SANDI_DEMO. */
export const KATA_SANDI_DEMO = 'firdaus123';

export const PETUGAS: {
  username: string;
  nama: string;
  peran: 'SUPERADMIN' | 'ADMISI' | 'PERAWAT_POLI' | 'PETUGAS_PENUNJANG' | 'DOKTER_PENUNJANG' | 'MANAJEMEN' | 'IT';
  poli?: string;
  unit?: string;
}[] = [
  { username: 'admin', nama: 'Administrator Sistem', peran: 'SUPERADMIN' },
  { username: 'admisi', nama: 'Nur Aisyah (Admisi)', peran: 'ADMISI' },
  { username: 'perawat.pd', nama: 'Ns. Fitri Handayani (Poli PD)', peran: 'PERAWAT_POLI', poli: 'PD' },
  { username: 'perawat.anak', nama: 'Ns. Yohana Sari (Poli Anak)', peran: 'PERAWAT_POLI', poli: 'AN' },
  { username: 'perawat.og', nama: 'Ns. Maria Ulfa (Poli Obgyn)', peran: 'PERAWAT_POLI', poli: 'OG' },
  { username: 'lab', nama: 'Dimas Saputra, A.Md.AK (Lab)', peran: 'PETUGAS_PENUNJANG', unit: 'LAB' },
  { username: 'radiologi', nama: 'Andi Kurniawan, A.Md.Rad (Radiologi)', peran: 'PETUGAS_PENUNJANG', unit: 'RAD-CT' },
  { username: 'hd', nama: 'Ns. Bayu Pratama (Hemodialisa)', peran: 'PETUGAS_PENUNJANG', unit: 'HD' },
  { username: 'mcu', nama: 'Lina Marpaung (MCU)', peran: 'PETUGAS_PENUNJANG', unit: 'MCU' },
  // Dokter penanggung jawab penunjang (nama FIKTIF; nama sebenarnya menunggu data RS, docs/09).
  { username: 'dr.lab', nama: 'dr. Lestari Wulandari, Sp.PK', peran: 'DOKTER_PENUNJANG', unit: 'LAB' },
  { username: 'dr.rad', nama: 'dr. Hendra Kusuma, Sp.Rad', peran: 'DOKTER_PENUNJANG', unit: 'RAD-RO' },
  { username: 'dr.mcu', nama: 'dr. Arini Putri, Sp.Ok', peran: 'DOKTER_PENUNJANG', unit: 'MCU' },
  { username: 'manajemen', nama: 'Manajemen RS', peran: 'MANAJEMEN' },
  { username: 'it', nama: 'Tim IT', peran: 'IT' },
];
