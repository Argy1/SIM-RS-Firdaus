/**
 * 18 poliklinik Firdaus Hospital (sumber: rsfirdaus.com, diambil 24 November 2026).
 * Kode dipakai sebagai awalan nomor antrean. Lokasi ruang masih contoh (menunggu data RS, B11).
 * Kode BPJS mengikuti kode poli umum di VClaim; null bila belum pasti.
 */
export type PoliSeed = {
  kode: string;
  nama: string;
  slug: string;
  kodeBpjs: string | null;
  lokasi: string;
  layanan: string[];
  /** Durasi rata-rata pelayanan per pasien (menit). */
  durasi?: number;
};

export const POLI: PoliSeed[] = [
  {
    kode: 'PD',
    nama: 'Penyakit Dalam',
    slug: 'penyakit-dalam',
    kodeBpjs: 'INT',
    lokasi: 'Lantai 1 · Ruang 101',
    layanan: ['Saluran cerna', 'Ginjal', 'Hipertensi', 'Infeksi', 'Alergi & imunologi', 'Diabetes'],
  },
  {
    kode: 'AN',
    nama: 'Anak',
    slug: 'anak',
    kodeBpjs: 'ANA',
    lokasi: 'Lantai 1 · Ruang 102',
    layanan: ['Kesehatan anak 0–17 tahun', 'Gizi & pola makan', 'Imunisasi dasar & lanjutan', 'Tumbuh kembang'],
  },
  {
    kode: 'OG',
    nama: 'Obstetri & Ginekologi',
    slug: 'obstetri-ginekologi',
    kodeBpjs: 'OBG',
    lokasi: 'Lantai 1 · Ruang 103',
    layanan: ['USG kandungan 2D & 4D', 'Pemeriksaan kehamilan terpadu', 'KB & pemasangan IUD', 'Ginekologi'],
  },
  {
    kode: 'OS',
    nama: 'Subspesialis Obginsos',
    slug: 'obginsos',
    kodeBpjs: 'OBG',
    lokasi: 'Lantai 1 · Ruang 103',
    layanan: ['Kehamilan risiko penularan', 'Kesehatan reproduksi remaja', 'Kasus kekerasan pada wanita'],
  },
  {
    kode: 'BD',
    nama: 'Bedah',
    slug: 'bedah',
    kodeBpjs: 'BED',
    lokasi: 'Lantai 1 · Ruang 104',
    layanan: ['Konsultasi bedah umum', 'Tindakan bedah minor', 'Kontrol pascaoperasi'],
  },
  {
    kode: 'SR',
    nama: 'Saraf',
    slug: 'saraf',
    kodeBpjs: 'SAR',
    lokasi: 'Lantai 1 · Ruang 105',
    layanan: ['Stroke', 'Nyeri (pain intervensi)', 'Epilepsi & kejang', 'EEG & EMG', 'Neuropati'],
  },
  {
    kode: 'JT',
    nama: 'Jantung',
    slug: 'jantung',
    kodeBpjs: 'JAN',
    lokasi: 'Lantai 1 · Ruang 106',
    layanan: ['Konsultasi jantung', 'EKG', 'Ekokardiografi', 'Treadmill test'],
  },
  {
    kode: 'PR',
    nama: 'Paru & Pernapasan',
    slug: 'paru-pernapasan',
    kodeBpjs: 'PAR',
    lokasi: 'Lantai 1 · Ruang 107',
    layanan: ['Spirometri', 'Bronkoskopi', 'Klinik TB resisten obat', 'DLCO & CPX'],
  },
  {
    kode: 'UR',
    nama: 'Urologi',
    slug: 'urologi',
    kodeBpjs: 'URO',
    lokasi: 'Lantai 2 · Ruang 201',
    layanan: ['Batu saluran kemih', 'Gangguan prostat', 'Infeksi saluran kemih', 'Rekonstruksi urologi'],
  },
  {
    kode: 'TH',
    nama: 'THT',
    slug: 'tht',
    kodeBpjs: 'THT',
    lokasi: 'Lantai 2 · Ruang 202',
    layanan: ['Gangguan telinga, hidung, tenggorokan', 'Endoskopi THT', 'Operasi tonsil'],
  },
  {
    kode: 'MT',
    nama: 'Mata',
    slug: 'mata',
    kodeBpjs: 'MAT',
    lokasi: 'Lantai 2 · Ruang 203',
    layanan: ['Pemeriksaan mata umum', 'Operasi katarak (phaco)', 'Glaukoma', 'Kelainan refraksi'],
  },
  {
    kode: 'KK',
    nama: 'Kulit & Kelamin',
    slug: 'kulit-kelamin',
    kodeBpjs: 'KLT',
    lokasi: 'Lantai 2 · Ruang 204',
    layanan: ['Penyakit kulit', 'Infeksi kulit', 'Kosmetik medik'],
  },
  {
    kode: 'OT',
    nama: 'Orthopedi & Traumatologi',
    slug: 'orthopedi',
    kodeBpjs: 'ORT',
    lokasi: 'Lantai 2 · Ruang 205',
    layanan: ['Ortopedi umum', 'Penggantian sendi', 'Pemulihan cedera'],
  },
  {
    kode: 'GG',
    nama: 'Gigi',
    slug: 'gigi',
    kodeBpjs: 'GIG',
    lokasi: 'Lantai 2 · Ruang 206',
    layanan: ['Perawatan gigi umum', 'Scaling & polishing', 'Estetika gigi', 'Direct veneer'],
    durasi: 20,
  },
  {
    kode: 'KJ',
    nama: 'Kejiwaan (Psikiatri & Psikolog)',
    slug: 'kejiwaan',
    kodeBpjs: 'JIW',
    lokasi: 'Lantai 2 · Ruang 207',
    layanan: ['Konsultasi psikiatri', 'Konseling individu & keluarga', 'Konseling anak & parenting', 'Terapi trauma & stres'],
    durasi: 20,
  },
  {
    kode: 'RM',
    nama: 'Rehabilitasi Medik',
    slug: 'rehabilitasi-medik',
    kodeBpjs: 'IRM',
    lokasi: 'Lantai 3 · Ruang Rehab',
    layanan: ['Konsultasi Sp.KFR', 'Fisioterapi (NDT, TENS, ESWT, IRR)', 'Terapi wicara', 'Tumbuh kembang anak'],
    durasi: 15,
  },
  {
    kode: 'OK',
    nama: 'Okupasi',
    slug: 'okupasi',
    kodeBpjs: null,
    lokasi: 'Lantai 3 · Ruang 301',
    layanan: ['Penyakit akibat kerja', 'Review MCU karyawan', 'Return to work', 'Penilaian kecacatan'],
    durasi: 15,
  },
  {
    kode: 'RD',
    nama: 'Radiologi (Konsultasi)',
    slug: 'radiologi',
    kodeBpjs: null,
    lokasi: 'Lantai 1 · Instalasi Radiologi',
    layanan: ['Konsultasi hasil rontgen, USG, dan CT scan'],
  },
];
