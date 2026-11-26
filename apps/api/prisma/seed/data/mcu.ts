/**
 * Paket Medical Check Up — nama, isi, dan harga dari rsfirdaus.com/medical-check-up (24 November 2026).
 * `layanan` merujuk kode LayananPenunjang (penunjang.ts); null = item tanpa layanan khusus.
 */
export type PaketMcuSeed = {
  kode: string;
  nama: string;
  deskripsi: string;
  harga: number;
  persiapan?: string;
  item: { nama: string; layanan: string | null }[];
};

const PERSIAPAN_PUASA = 'Puasa 10–12 jam sebelum pemeriksaan (boleh minum air putih). Datang paling lambat pukul 09.00.';

const DASAR = [
  { nama: 'Pemeriksaan fisik dan anamnesis', layanan: 'MCU-FISIK' },
  { nama: 'Konsultasi dokter umum & review dokter okupasi', layanan: 'MCU-KONSUL' },
];

export const PAKET_MCU: PaketMcuSeed[] = [
  {
    kode: 'MCU-PLATINUM',
    nama: 'MCU Platinum',
    deskripsi:
      'Pemeriksaan paling lengkap untuk gambaran menyeluruh kondisi kesehatan. Direkomendasikan bagi profesional, eksekutif, atau yang ingin pemantauan lebih mendalam.',
    harga: 1000000,
    persiapan: PERSIAPAN_PUASA,
    item: [
      ...DASAR,
      { nama: 'EKG (Elektrokardiogram)', layanan: 'MCU-EKG' },
      { nama: 'Rontgen Thorax', layanan: 'RO-THORAX' },
      { nama: 'Darah Rutin', layanan: 'LAB-DL' },
      { nama: 'Urine Lengkap', layanan: 'LAB-UL' },
      { nama: 'SGOT & SGPT', layanan: 'LAB-HATI' },
      { nama: 'Ureum & Kreatinin', layanan: 'LAB-GINJAL' },
      { nama: 'HbA1c', layanan: 'LAB-HBA1C' },
      { nama: 'Gula Darah Puasa', layanan: 'LAB-GDP' },
      { nama: 'Kolesterol Total, HDL, LDL, Trigliserida', layanan: 'LAB-LIPID' },
      { nama: 'Asam Urat', layanan: 'LAB-AU' },
    ],
  },
  {
    kode: 'MCU-GOLD',
    nama: 'MCU Gold',
    deskripsi: 'Pemeriksaan lebih komprehensif dengan tambahan parameter laboratorium untuk deteksi dini berbagai gangguan kesehatan.',
    harga: 875000,
    persiapan: PERSIAPAN_PUASA,
    item: [
      ...DASAR,
      { nama: 'Rontgen Thorax', layanan: 'RO-THORAX' },
      { nama: 'Darah Rutin', layanan: 'LAB-DL' },
      { nama: 'Urine Lengkap', layanan: 'LAB-UL' },
      { nama: 'SGOT & SGPT', layanan: 'LAB-HATI' },
      { nama: 'Kreatinin', layanan: 'LAB-GINJAL' },
      { nama: 'Gula Darah Puasa', layanan: 'LAB-GDP' },
    ],
  },
  {
    kode: 'MCU-SILVER',
    nama: 'MCU Silver',
    deskripsi: 'Pemeriksaan kesehatan dasar yang praktis dan terjangkau untuk gambaran umum kondisi tubuh.',
    harga: 750000,
    item: [
      ...DASAR,
      { nama: 'Rontgen Thorax', layanan: 'RO-THORAX' },
      { nama: 'Darah Rutin', layanan: 'LAB-DL' },
      { nama: 'Urine Lengkap', layanan: 'LAB-UL' },
    ],
  },
  {
    kode: 'MCU-TREADMILL',
    nama: 'Pemeriksaan Treadmill',
    deskripsi: 'Tes latih beban jantung untuk menilai respons jantung saat beraktivitas.',
    harga: 400000,
    persiapan: 'Makan ringan 2 jam sebelumnya. Pakai pakaian olahraga dan sepatu kets.',
    item: [{ nama: 'Treadmill Test', layanan: 'MCU-TREADMILL' }],
  },
  {
    kode: 'MCU-SPIRO',
    nama: 'Pemeriksaan Spirometri',
    deskripsi: 'Pemeriksaan fungsi paru untuk menilai kapasitas dan aliran udara pernapasan.',
    harga: 250000,
    persiapan: 'Tidak merokok minimal 4 jam sebelum pemeriksaan.',
    item: [{ nama: 'Spirometri', layanan: 'MCU-SPIRO' }],
  },
  {
    kode: 'MCU-AUDIO',
    nama: 'Pemeriksaan Audiometri',
    deskripsi: 'Pemeriksaan fungsi pendengaran.',
    harga: 200000,
    persiapan: 'Hindari paparan suara bising 12 jam sebelum pemeriksaan.',
    item: [{ nama: 'Audiometri', layanan: 'MCU-AUDIO' }],
  },
];
