/**
 * Unit & layanan penunjang.
 * Jam buka memakai nilai default docs/09 B8 (lab 07.00–21.00, radiologi 08.00–20.00, HD 3 shift).
 * Harga layanan adalah CONTOH untuk demo, kecuali paket MCU (lihat mcu.ts) yang diambil dari website.
 * Daftar lab tanpa pengantar (APS) mengikuti default docs/09 B6.
 */
export type UnitSeed = {
  kode: string;
  nama: string;
  jenis: 'LAB' | 'RADIOLOGI' | 'HD' | 'MCU' | 'REHAB';
  modalitas?: string;
  lokasi: string;
  hariBuka: number[];
  jamBuka: string;
  jamTutup: string;
  durasiSlotMenit: number;
  kapasitasPerSlot: number;
  tanpaSlotJam?: boolean;
  layanan: LayananSeed[];
};

export type LayananSeed = {
  kode: string;
  nama: string;
  kategori?: string;
  harga: number;
  pengantar?: boolean;
  puasaJam?: number;
  persiapan?: string;
  durasi?: number;
  estimasiHasil?: string;
};

const SEN_SAB = [1, 2, 3, 4, 5, 6];

export const UNIT_PENUNJANG: UnitSeed[] = [
  {
    kode: 'LAB',
    nama: 'Laboratorium',
    jenis: 'LAB',
    lokasi: 'Lantai 1 · Laboratorium',
    hariBuka: [1, 2, 3, 4, 5, 6, 7],
    jamBuka: '07:00',
    jamTutup: '21:00',
    // Lab tanpa slot jam: satu kuota harian (docs/03 §6).
    durasiSlotMenit: 840,
    kapasitasPerSlot: 120,
    tanpaSlotJam: true,
    layanan: [
      { kode: 'LAB-DL', nama: 'Darah Rutin (Hematologi Lengkap)', kategori: 'Hematologi', harga: 120000, estimasiHasil: '2 jam' },
      { kode: 'LAB-GDP', nama: 'Gula Darah Puasa', kategori: 'Kimia darah', harga: 35000, puasaJam: 10, estimasiHasil: '1 jam' },
      { kode: 'LAB-GD2PP', nama: 'Gula Darah 2 Jam PP', kategori: 'Kimia darah', harga: 35000, persiapan: 'Diambil 2 jam setelah makan.', estimasiHasil: '1 jam' },
      { kode: 'LAB-GDS', nama: 'Gula Darah Sewaktu', kategori: 'Kimia darah', harga: 30000, estimasiHasil: '1 jam' },
      { kode: 'LAB-KOL', nama: 'Kolesterol Total', kategori: 'Kimia darah', harga: 45000, puasaJam: 10, estimasiHasil: '2 jam' },
      { kode: 'LAB-LIPID', nama: 'Profil Lipid (Kolesterol, HDL, LDL, Trigliserida)', kategori: 'Kimia darah', harga: 200000, puasaJam: 10, estimasiHasil: '3 jam' },
      { kode: 'LAB-AU', nama: 'Asam Urat', kategori: 'Kimia darah', harga: 40000, estimasiHasil: '2 jam' },
      { kode: 'LAB-UL', nama: 'Urine Lengkap', kategori: 'Urinalisis', harga: 60000, persiapan: 'Bawa sampel urine pagi pertama bila memungkinkan.', estimasiHasil: '2 jam' },
      { kode: 'LAB-HBA1C', nama: 'HbA1c', kategori: 'Kimia darah', harga: 250000, pengantar: true, estimasiHasil: '1 hari' },
      { kode: 'LAB-HATI', nama: 'Fungsi Hati (SGOT, SGPT)', kategori: 'Kimia darah', harga: 110000, pengantar: true, estimasiHasil: '3 jam' },
      { kode: 'LAB-GINJAL', nama: 'Fungsi Ginjal (Ureum, Kreatinin)', kategori: 'Kimia darah', harga: 110000, pengantar: true, estimasiHasil: '3 jam' },
      { kode: 'LAB-ELEK', nama: 'Elektrolit (Na, K, Cl)', kategori: 'Kimia darah', harga: 180000, pengantar: true, estimasiHasil: '3 jam' },
      { kode: 'LAB-HBSAG', nama: 'HBsAg', kategori: 'Imunoserologi', harga: 90000, pengantar: true, estimasiHasil: '3 jam' },
      { kode: 'LAB-NS1', nama: 'Dengue NS1 Antigen', kategori: 'Imunoserologi', harga: 250000, pengantar: true, estimasiHasil: '3 jam' },
    ],
  },
  {
    kode: 'RAD-RO',
    nama: 'Radiologi · Rontgen',
    jenis: 'RADIOLOGI',
    modalitas: 'RONTGEN',
    lokasi: 'Lantai 1 · Instalasi Radiologi',
    hariBuka: SEN_SAB,
    jamBuka: '08:00',
    jamTutup: '20:00',
    durasiSlotMenit: 10,
    kapasitasPerSlot: 1,
    layanan: [
      { kode: 'RO-THORAX', nama: 'Rontgen Thorax PA', harga: 150000, pengantar: true, durasi: 10, persiapan: 'Lepas perhiasan & benda logam di dada.', estimasiHasil: '1 hari' },
      { kode: 'RO-EKSTREM', nama: 'Rontgen Ekstremitas', harga: 175000, pengantar: true, durasi: 10, estimasiHasil: '1 hari' },
      { kode: 'RO-LUMBAL', nama: 'Rontgen Lumbosakral', harga: 200000, pengantar: true, durasi: 15, estimasiHasil: '1 hari' },
    ],
  },
  {
    kode: 'RAD-USG',
    nama: 'Radiologi · USG',
    jenis: 'RADIOLOGI',
    modalitas: 'USG',
    lokasi: 'Lantai 1 · Instalasi Radiologi',
    hariBuka: SEN_SAB,
    jamBuka: '08:00',
    jamTutup: '20:00',
    durasiSlotMenit: 20,
    kapasitasPerSlot: 1,
    layanan: [
      { kode: 'USG-ABD', nama: 'USG Abdomen', harga: 350000, pengantar: true, puasaJam: 6, durasi: 30, persiapan: 'Puasa 6 jam. Minum air putih dan tahan buang air kecil 1 jam sebelum pemeriksaan.', estimasiHasil: '1 hari' },
      { kode: 'USG-MAMMAE', nama: 'USG Mammae', harga: 300000, pengantar: true, durasi: 30, estimasiHasil: '1 hari' },
      { kode: 'USG-TIROID', nama: 'USG Tiroid', harga: 300000, pengantar: true, durasi: 30, estimasiHasil: '1 hari' },
    ],
  },
  {
    kode: 'RAD-CT',
    nama: 'Radiologi · CT Scan',
    jenis: 'RADIOLOGI',
    modalitas: 'CT',
    lokasi: 'Lantai 1 · Instalasi Radiologi',
    hariBuka: SEN_SAB,
    jamBuka: '08:00',
    jamTutup: '20:00',
    durasiSlotMenit: 30,
    kapasitasPerSlot: 1,
    layanan: [
      { kode: 'CT-KEPALA', nama: 'CT Scan Kepala tanpa Kontras', harga: 900000, pengantar: true, durasi: 20, estimasiHasil: '1 hari' },
      {
        kode: 'CT-KEPALA-K',
        nama: 'CT Scan Kepala dengan Kontras',
        harga: 1500000,
        pengantar: true,
        puasaJam: 4,
        durasi: 30,
        persiapan: 'Puasa 4 jam. Bawa hasil lab ureum & kreatinin terbaru (maks. 1 bulan).',
        estimasiHasil: '1 hari',
      },
      { kode: 'CT-THORAX', nama: 'CT Scan Thorax', harga: 1200000, pengantar: true, durasi: 20, estimasiHasil: '1 hari' },
      {
        kode: 'CT-ABD-K',
        nama: 'CT Scan Abdomen dengan Kontras',
        harga: 1900000,
        pengantar: true,
        puasaJam: 6,
        durasi: 30,
        persiapan: 'Puasa 6 jam. Bawa hasil lab ureum & kreatinin terbaru (maks. 1 bulan).',
        estimasiHasil: '1 hari',
      },
    ],
  },
  {
    kode: 'HD',
    nama: 'Hemodialisa',
    jenis: 'HD',
    lokasi: 'Lantai 3 · Unit Hemodialisa',
    hariBuka: SEN_SAB,
    jamBuka: '06:00',
    jamTutup: '21:00',
    /** 3 shift × 5 jam. */
    durasiSlotMenit: 300,
    kapasitasPerSlot: 10,
    layanan: [
      { kode: 'HD-RUTIN', nama: 'Hemodialisa Rutin', harga: 1000000, pengantar: true, durasi: 300, persiapan: 'Datang 30 menit sebelum shift. Bawa buku catatan HD.' },
    ],
  },
  {
    kode: 'MCU',
    nama: 'Medical Check Up',
    jenis: 'MCU',
    lokasi: 'Lantai 3 · Ruang MCU',
    hariBuka: SEN_SAB,
    jamBuka: '07:30',
    jamTutup: '12:00',
    // MCU memakai kuota harian; pasien datang pagi karena puasa (docs/03 §6).
    durasiSlotMenit: 270,
    kapasitasPerSlot: 20,
    tanpaSlotJam: true,
    layanan: [
      { kode: 'MCU-FISIK', nama: 'Pemeriksaan fisik dan anamnesis', harga: 0 },
      { kode: 'MCU-KONSUL', nama: 'Konsultasi dokter umum & review dokter okupasi', harga: 0 },
      { kode: 'MCU-EKG', nama: 'EKG (Elektrokardiogram)', harga: 150000 },
      { kode: 'MCU-TREADMILL', nama: 'Treadmill Test', harga: 400000, durasi: 45 },
      { kode: 'MCU-SPIRO', nama: 'Spirometri', harga: 250000, durasi: 20 },
      { kode: 'MCU-AUDIO', nama: 'Audiometri', harga: 200000, durasi: 20 },
    ],
  },
  {
    kode: 'REHAB',
    nama: 'Rehabilitasi Medik · Terapi',
    jenis: 'REHAB',
    lokasi: 'Lantai 3 · Ruang Rehab',
    // Senin–Kamis 08.00–21.00, Sabtu 08.00–18.00 (website).
    hariBuka: [1, 2, 3, 4, 6],
    jamBuka: '08:00',
    jamTutup: '21:00',
    durasiSlotMenit: 30,
    kapasitasPerSlot: 4,
    layanan: [
      { kode: 'RM-NDT', nama: 'NDT (Neuro Developmental Treatment)', harga: 150000, pengantar: true, durasi: 30 },
      { kode: 'RM-TENS', nama: 'TENS', harga: 100000, pengantar: true, durasi: 20 },
      { kode: 'RM-ESWT', nama: 'ESWT', harga: 400000, pengantar: true, durasi: 20 },
      { kode: 'RM-IRR', nama: 'Infra Red Radiation (IRR)', harga: 75000, pengantar: true, durasi: 15 },
      { kode: 'RM-WICARA', nama: 'Terapi Wicara', harga: 175000, pengantar: true, durasi: 45 },
      { kode: 'RM-WICARA-A', nama: 'Terapi Wicara Anak', harga: 175000, pengantar: true, durasi: 45 },
      { kode: 'RM-TUMBANG', nama: 'Terapi Gangguan Tumbuh Kembang Anak', harga: 200000, pengantar: true, durasi: 45 },
    ],
  },
];
