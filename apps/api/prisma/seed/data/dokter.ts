/**
 * Dokter & jadwal praktik Firdaus Hospital.
 * Sumber: halaman tiap poli, poster Poli Eksekutif, dan poster Sunday Clinic di rsfirdaus.com
 * (diambil 24 November 2026). Hari: 1 = Senin ... 7 = Minggu.
 *
 * Catatan data (perlu dikonfirmasi RS, lihat docs/09 B12):
 * - Jadwal Poli Eksekutif yang persis sama dengan jadwal reguler tidak dibuat dua kali (dr. Glenda, dr. Kevin hari Jumat).
 * - Jam "selesai" di website diganti perkiraan +3 jam dan ditandai tentatif.
 * - dr. Arie Widayasa tercantum di Poli Obgyn dan Poli Obginsos pada jam yang sama.
 */
export type JadwalSeed = {
  hari: number[];
  mulai: string;
  /** null = "selesai" di website. */
  selesai: string | null;
  klinik?: 'REGULER' | 'EKSEKUTIF' | 'SUNDAY';
  catatan?: string;
};

export type DokterSeed = {
  nama: string;
  spesialisasi: string;
  perjanjian?: boolean;
  praktik: { poli: string; jadwal: JadwalSeed[] }[];
};

const SEN = 1, SEL = 2, RAB = 3, KAM = 4, JUM = 5, SAB = 6, MIN = 7;
const SEN_JUM = [SEN, SEL, RAB, KAM, JUM];

export const DOKTER: DokterSeed[] = [
  // ── Penyakit Dalam ──
  { nama: 'dr. Petry, Sp.PD', spesialisasi: 'Sp.PD', praktik: [{ poli: 'PD', jadwal: [{ hari: [SEN, KAM], mulai: '12:30', selesai: null }] }] },
  { nama: 'dr. Elisabet Sipayung, Sp.PD', spesialisasi: 'Sp.PD', praktik: [{ poli: 'PD', jadwal: [{ hari: [SEN, RAB, KAM, JUM], mulai: '16:00', selesai: '18:00' }] }] },
  { nama: 'dr. Kresna Adhiatma, Sp.PD', spesialisasi: 'Sp.PD', praktik: [{ poli: 'PD', jadwal: [{ hari: [SEL, RAB, JUM], mulai: '11:00', selesai: '13:00' }] }] },
  {
    nama: 'dr. Andi Ainun Zamira, M.M., Sp.PD',
    spesialisasi: 'Sp.PD',
    praktik: [
      {
        poli: 'PD',
        jadwal: [
          { hari: [SEL, RAB], mulai: '14:00', selesai: '17:00' },
          { hari: [SAB], mulai: '13:30', selesai: '16:30' },
          { hari: [MIN], mulai: '10:00', selesai: '12:00', klinik: 'SUNDAY' },
        ],
      },
    ],
  },
  {
    nama: 'dr. Rizki Savina, Sp.PD',
    spesialisasi: 'Sp.PD',
    praktik: [{ poli: 'PD', jadwal: [{ hari: [SEL, KAM], mulai: '08:00', selesai: '11:00' }, { hari: [RAB], mulai: '09:00', selesai: '11:00' }] }],
  },
  { nama: 'dr. Viky Adrian Damay, Sp.PD, AIFO-K', spesialisasi: 'Sp.PD', praktik: [{ poli: 'PD', jadwal: [{ hari: [SEL, KAM], mulai: '18:00', selesai: '20:00' }] }] },
  {
    nama: 'dr. Mukti Fahimi, Sp.PD, FINASIM',
    spesialisasi: 'Sp.PD',
    praktik: [{ poli: 'PD', jadwal: [{ hari: [SAB], mulai: '11:00', selesai: '13:00', catatan: 'Khusus pasien hemodialisa' }] }],
  },

  // ── Anak ──
  {
    nama: 'dr. Jully Kasie, Sp.A, M.A.R.S',
    spesialisasi: 'Sp.A',
    praktik: [
      {
        poli: 'AN',
        jadwal: [
          { hari: [SEN, SEL, RAB, KAM], mulai: '16:30', selesai: '20:00' },
          { hari: [JUM], mulai: '17:00', selesai: '20:30' },
          { hari: [SAB], mulai: '09:00', selesai: '12:00' },
          { hari: [SEN, RAB], mulai: '16:30', selesai: '18:00', klinik: 'EKSEKUTIF' },
          { hari: [SEL, KAM], mulai: '18:30', selesai: '19:30', klinik: 'EKSEKUTIF' },
          { hari: [JUM], mulai: '17:00', selesai: '18:30', klinik: 'EKSEKUTIF' },
          { hari: [SAB], mulai: '08:00', selesai: '10:00', klinik: 'EKSEKUTIF' },
        ],
      },
    ],
  },
  {
    nama: 'dr. Mira Fauziah, Sp.A, M.Ked(Ped)',
    spesialisasi: 'Sp.A',
    praktik: [
      {
        poli: 'AN',
        jadwal: [
          { hari: [SEN, KAM], mulai: '12:00', selesai: '15:00' },
          { hari: [SEL], mulai: '14:00', selesai: '17:00' },
          { hari: [RAB], mulai: '16:00', selesai: '19:00' },
          { hari: [JUM], mulai: '09:30', selesai: '11:30' },
          { hari: [SAB], mulai: '11:00', selesai: '14:00' },
          { hari: [SEN], mulai: '16:00', selesai: '17:00', klinik: 'EKSEKUTIF' },
          { hari: [SEL, RAB], mulai: '12:00', selesai: '13:00', klinik: 'EKSEKUTIF' },
          { hari: [KAM], mulai: '14:00', selesai: '15:00', klinik: 'EKSEKUTIF' },
          { hari: [JUM], mulai: '11:00', selesai: '12:00', klinik: 'EKSEKUTIF' },
          { hari: [SAB], mulai: '15:00', selesai: '16:00', klinik: 'EKSEKUTIF' },
          { hari: [MIN], mulai: '16:00', selesai: '18:00', klinik: 'SUNDAY', catatan: 'Dengan perjanjian' },
        ],
      },
    ],
  },
  { nama: 'dr. Kevin Radityya Trisulo, Sp.A', spesialisasi: 'Sp.A', praktik: [{ poli: 'AN', jadwal: [{ hari: [SEL, KAM, JUM], mulai: '08:00', selesai: '11:00' }] }] },

  // ── Obstetri & Ginekologi / Obginsos ──
  {
    nama: 'dr. Arie Widayasa, Sp.OG, Subsp.Obginsos, M.A.R.S',
    spesialisasi: 'Sp.OG, Subsp.Obginsos',
    praktik: [
      { poli: 'OG', jadwal: [{ hari: [SEN, RAB, JUM], mulai: '14:00', selesai: '17:00' }] },
      { poli: 'OS', jadwal: [{ hari: [SEN, RAB, JUM], mulai: '14:00', selesai: '17:00' }] },
    ],
  },
  {
    nama: 'dr. Damarizqa Dara Sjahruddin, Sp.OG, M.Ked.Klin',
    spesialisasi: 'Sp.OG',
    praktik: [
      {
        poli: 'OG',
        jadwal: [
          { hari: [SEN, RAB, JUM], mulai: '09:00', selesai: '12:30' },
          { hari: [SEL], mulai: '13:00', selesai: '17:00' },
          { hari: [KAM], mulai: '13:00', selesai: '16:00' },
          { hari: [SAB], mulai: '12:30', selesai: '15:30' },
        ],
      },
    ],
  },
  {
    nama: 'dr. Fay Fery Pardomuan, Sp.OG',
    spesialisasi: 'Sp.OG',
    praktik: [
      {
        poli: 'OG',
        jadwal: [
          { hari: [SEN, SEL, RAB, KAM, JUM], mulai: '07:00', selesai: '08:30' },
          { hari: [SEN, SEL, RAB, JUM], mulai: '18:00', selesai: '21:00' },
          { hari: [KAM], mulai: '17:00', selesai: '19:30' },
          { hari: [SAB], mulai: '09:00', selesai: '12:00' },
        ],
      },
    ],
  },

  // ── Bedah ──
  {
    nama: 'dr. Kenneth Gunawan, Sp.B, FICS',
    spesialisasi: 'Sp.B',
    praktik: [
      {
        poli: 'BD',
        jadwal: [
          { hari: SEN_JUM, mulai: '08:00', selesai: '12:00' },
          { hari: [SAB], mulai: '09:00', selesai: '12:00' },
          { hari: SEN_JUM, mulai: '09:00', selesai: '13:00', klinik: 'EKSEKUTIF' },
          { hari: [SAB], mulai: '10:30', selesai: '14:00', klinik: 'EKSEKUTIF' },
        ],
      },
    ],
  },
  {
    nama: 'dr. Glenda Angeline, Sp.B',
    spesialisasi: 'Sp.B',
    praktik: [{ poli: 'BD', jadwal: [{ hari: [SEL, KAM], mulai: '17:00', selesai: '19:00' }, { hari: [SAB], mulai: '09:00', selesai: '10:00' }] }],
  },
  { nama: 'dr. Fitran Amansyah, Sp.B', spesialisasi: 'Sp.B', praktik: [{ poli: 'BD', jadwal: [{ hari: [SEN, RAB, JUM], mulai: '17:00', selesai: '20:00' }] }] },
  {
    nama: 'dr. Angie Beatrice Willeam, Sp.B',
    spesialisasi: 'Sp.B',
    praktik: [
      {
        poli: 'BD',
        jadwal: [
          { hari: SEN_JUM, mulai: '13:00', selesai: '17:00' },
          { hari: [SEL, KAM], mulai: '19:00', selesai: '21:00' },
        ],
      },
    ],
  },

  // ── Saraf ──
  { nama: 'dr. Dewi Hastuty, Sp.N', spesialisasi: 'Sp.N', praktik: [{ poli: 'SR', jadwal: [{ hari: [SEN, RAB, JUM], mulai: '16:00', selesai: null }] }] },
  {
    nama: 'dr. Maria Lawrensia, Sp.N',
    spesialisasi: 'Sp.N',
    praktik: [
      {
        poli: 'SR',
        jadwal: [
          { hari: [SEL, KAM], mulai: '17:00', selesai: '20:00' },
          { hari: [SAB], mulai: '09:00', selesai: '12:00' },
          { hari: [KAM], mulai: '20:00', selesai: null, klinik: 'EKSEKUTIF', catatan: 'Dengan perjanjian' },
          { hari: [SAB], mulai: '14:00', selesai: '15:00', klinik: 'EKSEKUTIF' },
        ],
      },
    ],
  },
  {
    nama: 'dr. Daynuri, Sp.N',
    spesialisasi: 'Sp.N',
    praktik: [{ poli: 'SR', jadwal: [{ hari: [SEL], mulai: '12:30', selesai: '14:30' }, { hari: [RAB, KAM], mulai: '12:00', selesai: '16:00' }] }],
  },
  {
    nama: 'dr. Mason Rubianto, Sp.N',
    spesialisasi: 'Sp.N',
    praktik: [{ poli: 'SR', jadwal: [{ hari: [SEN, SEL, RAB], mulai: '08:00', selesai: '11:30' }, { hari: [JUM], mulai: '08:30', selesai: '12:00' }] }],
  },

  // ── Jantung ──
  { nama: 'dr. Jansen Chitrahadinata, Sp.JP, AIFO-K', spesialisasi: 'Sp.JP', praktik: [{ poli: 'JT', jadwal: [{ hari: [SEN, RAB, KAM, JUM], mulai: '07:00', selesai: '11:00' }] }] },

  // ── Paru ──
  {
    nama: 'Dr. dr. Bahtiar Husain, Sp.P, M.H.Kes',
    spesialisasi: 'Sp.P',
    praktik: [{ poli: 'PR', jadwal: [{ hari: [SEN, RAB], mulai: '10:00', selesai: '12:00' }, { hari: [JUM], mulai: '10:00', selesai: null }] }],
  },
  {
    nama: "Dr. dr. Abul A'la Al Maududi, Sp.P, S.H.I., M.A., M.Si",
    spesialisasi: 'Sp.P',
    praktik: [
      {
        poli: 'PR',
        jadwal: [
          { hari: [SEN, RAB, KAM], mulai: '14:30', selesai: '16:00' },
          { hari: [SEL], mulai: '11:00', selesai: '13:00' },
          { hari: [JUM], mulai: '14:00', selesai: '16:00' },
          { hari: [SAB], mulai: '07:00', selesai: '08:30' },
        ],
      },
    ],
  },
  {
    nama: 'dr. Mia Herdiani Achmad, Sp.P',
    spesialisasi: 'Sp.P',
    praktik: [
      {
        poli: 'PR',
        jadwal: [
          { hari: SEN_JUM, mulai: '17:00', selesai: '19:00' },
          { hari: [SAB], mulai: '11:00', selesai: '13:00' },
          { hari: [MIN], mulai: '14:00', selesai: '15:00', klinik: 'SUNDAY', catatan: 'Dengan perjanjian' },
        ],
      },
    ],
  },
  { nama: 'dr. Atmasari Pratiwi, Sp.P', spesialisasi: 'Sp.P', praktik: [{ poli: 'PR', jadwal: [{ hari: [SEL, KAM, SAB], mulai: '14:00', selesai: '16:00' }] }] },

  // ── Urologi ──
  {
    nama: 'dr. N. Abraham, Sp.U',
    spesialisasi: 'Sp.U',
    praktik: [{ poli: 'UR', jadwal: [{ hari: SEN_JUM, mulai: '16:00', selesai: '18:00' }, { hari: [SAB], mulai: '10:00', selesai: '12:00' }] }],
  },

  // ── THT ──
  { nama: 'dr. Hari Haksono, Sp.THT-KL', spesialisasi: 'Sp.THT-KL', praktik: [{ poli: 'TH', jadwal: [{ hari: [KAM], mulai: '17:00', selesai: '19:00' }] }] },
  { nama: 'dr. Sofiatun Nurhuda Putri, Sp.THT-KL', spesialisasi: 'Sp.THT-KL', praktik: [{ poli: 'TH', jadwal: [{ hari: [RAB, KAM], mulai: '08:00', selesai: '10:00' }] }] },
  {
    nama: 'dr. Ahmad Fauzi, Sp.THT-KL, M.Biomed',
    spesialisasi: 'Sp.THT-KL',
    praktik: [{ poli: 'TH', jadwal: [{ hari: [SEL, RAB], mulai: '16:00', selesai: '19:00' }, { hari: [SAB], mulai: '09:00', selesai: '12:00' }] }],
  },

  // ── Mata ──
  {
    nama: 'dr. Ratika Suganda, Sp.M',
    spesialisasi: 'Sp.M',
    praktik: [
      {
        poli: 'MT',
        jadwal: [
          { hari: [SEL], mulai: '17:00', selesai: '19:00' },
          { hari: [RAB], mulai: '15:00', selesai: '17:00' },
          { hari: [KAM], mulai: '13:00', selesai: '15:00' },
        ],
      },
    ],
  },
  {
    nama: 'dr. Lydia Margaretha, Sp.M',
    spesialisasi: 'Sp.M',
    praktik: [{ poli: 'MT', jadwal: [{ hari: [SEN], mulai: '14:00', selesai: '16:00' }, { hari: [SEL, JUM], mulai: '08:00', selesai: '11:00' }] }],
  },
  {
    nama: 'dr. Ratna Dewi, Sp.M',
    spesialisasi: 'Sp.M',
    praktik: [{ poli: 'MT', jadwal: [{ hari: [MIN], mulai: '10:00', selesai: '12:00', klinik: 'SUNDAY', catatan: 'Dengan perjanjian' }] }],
  },

  // ── Kulit & Kelamin ──
  {
    nama: 'dr. Sri Lestari, Sp.DVE',
    spesialisasi: 'Sp.DVE',
    praktik: [{ poli: 'KK', jadwal: [{ hari: [RAB], mulai: '09:00', selesai: '11:00' }, { hari: [SAB], mulai: '08:00', selesai: '10:00' }] }],
  },
  { nama: 'dr. Aisha Triani, Sp.DVE', spesialisasi: 'Sp.DVE', praktik: [{ poli: 'KK', jadwal: [{ hari: [SEN, KAM, JUM], mulai: '09:00', selesai: '11:00' }] }] },

  // ── Orthopedi ──
  {
    nama: 'dr. Sonny Wijanarko, Sp.OT',
    spesialisasi: 'Sp.OT',
    praktik: [
      {
        poli: 'OT',
        jadwal: [
          { hari: [SEN, RAB], mulai: '14:00', selesai: '17:00' },
          { hari: [JUM], mulai: '16:00', selesai: '18:00' },
          { hari: [SAB], mulai: '13:00', selesai: '15:00' },
        ],
      },
    ],
  },

  // ── Gigi ──
  { nama: 'drg. Tri Istarti', spesialisasi: 'Dokter Gigi', praktik: [{ poli: 'GG', jadwal: [{ hari: [SEN, RAB, JUM], mulai: '11:00', selesai: '13:00' }] }] },
  { nama: 'drg. Humaidah', spesialisasi: 'Dokter Gigi', praktik: [{ poli: 'GG', jadwal: [{ hari: [SEL, JUM], mulai: '19:00', selesai: '21:00' }] }] },
  {
    nama: 'drg. Yuli Sudiarti',
    spesialisasi: 'Dokter Gigi',
    praktik: [{ poli: 'GG', jadwal: [{ hari: [SEL], mulai: '11:00', selesai: '13:00' }, { hari: [RAB], mulai: '19:00', selesai: '21:00' }] }],
  },
  { nama: 'drg. Dian Pratiwi Mulya', spesialisasi: 'Dokter Gigi', praktik: [{ poli: 'GG', jadwal: [{ hari: [KAM], mulai: '10:00', selesai: '12:00' }] }] },
  {
    nama: 'drg. Annisa Ghassani',
    spesialisasi: 'Dokter Gigi',
    praktik: [{ poli: 'GG', jadwal: [{ hari: [KAM], mulai: '18:30', selesai: '20:30' }, { hari: [SAB], mulai: '15:00', selesai: '17:00' }] }],
  },

  // ── Kejiwaan ──
  { nama: 'dr. Alya Hananti, Sp.KJ', spesialisasi: 'Sp.KJ', praktik: [{ poli: 'KJ', jadwal: [{ hari: [SEL, RAB, KAM, JUM, SAB], mulai: '13:00', selesai: '15:00' }] }] },
  {
    nama: 'Devina Dwitiya Winarto, M.Psi, Psikolog',
    spesialisasi: 'Psikolog Klinis',
    perjanjian: true,
    praktik: [
      {
        poli: 'KJ',
        jadwal: [
          { hari: [SEL], mulai: '12:00', selesai: '14:00', catatan: 'Dengan perjanjian' },
          { hari: [KAM], mulai: '18:30', selesai: '20:30', catatan: 'Dengan perjanjian' },
          { hari: [SAB], mulai: '13:00', selesai: '15:00', catatan: 'Dengan perjanjian' },
        ],
      },
    ],
  },

  // ── Rehabilitasi Medik ──
  {
    nama: 'dr. Natanael Sinulingga, M.Ked.Klin, Sp.KFR, AIFO-K',
    spesialisasi: 'Sp.KFR',
    praktik: [
      {
        poli: 'RM',
        jadwal: [
          { hari: [SEN], mulai: '10:30', selesai: '12:00' },
          { hari: [SEL], mulai: '08:30', selesai: '10:00' },
          { hari: [RAB], mulai: '16:00', selesai: '17:30' },
          { hari: [KAM], mulai: '09:30', selesai: '11:00' },
        ],
      },
    ],
  },
  { nama: 'dr. Achmad Kadarusman, M.Ked.Klin, Sp.KFR', spesialisasi: 'Sp.KFR', praktik: [{ poli: 'RM', jadwal: [{ hari: [SEN, SAB], mulai: '14:00', selesai: '16:00' }] }] },

  // ── Okupasi ──
  {
    nama: 'dr. Nino Putri Arpeni, Sp.Ok, HIMA',
    spesialisasi: 'Sp.Ok',
    praktik: [
      {
        poli: 'OK',
        jadwal: [
          { hari: [SEN], mulai: '09:00', selesai: '11:00' },
          { hari: [SEL, KAM], mulai: '13:00', selesai: '15:00' },
          { hari: [SAB], mulai: '09:00', selesai: '11:00', catatan: 'Dengan perjanjian' },
        ],
      },
    ],
  },
  {
    nama: 'dr. Achmad Ghozali Thohir, MKK, Sp.Ok',
    spesialisasi: 'Sp.Ok',
    praktik: [{ poli: 'OK', jadwal: [{ hari: [RAB], mulai: '13:00', selesai: '17:00' }, { hari: [JUM], mulai: '09:00', selesai: '14:00' }] }],
  },

  // ── Radiologi ──
  {
    nama: 'dr. Deasy Biantong, Sp.Rad',
    spesialisasi: 'Sp.Rad',
    praktik: [{ poli: 'RD', jadwal: [{ hari: [SEN, RAB], mulai: '13:00', selesai: null }, { hari: [JUM], mulai: '09:00', selesai: null }] }],
  },
  {
    nama: 'dr. Stefanus Eric Sugijono, Sp.Rad',
    spesialisasi: 'Sp.Rad',
    praktik: [
      {
        poli: 'RD',
        jadwal: [
          { hari: [SEL], mulai: '12:30', selesai: null },
          { hari: [KAM], mulai: '14:00', selesai: null },
          { hari: [SAB], mulai: '08:00', selesai: null },
        ],
      },
    ],
  },
];
