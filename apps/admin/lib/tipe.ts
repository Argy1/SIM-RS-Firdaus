import type { StatusBooking } from '@firdaus/shared';

export type Poli = { id: string; kode: string; nama: string; lokasi: string | null; jumlahDokter: number };

export type Stub = {
  kodeBooking: string;
  nomorAntrean: string | null;
  urutan: number | null;
  status: StatusBooking;
  nama: string;
  pasienBaru: boolean;
  penjamin: string;
  sumber: string;
  noSep: string | null;
  estimasiJam: string | null;
  checkInPada: string | null;
  dipanggilPada: string | null;
  mulaiLayanPada: string | null;
  selesaiPada: string | null;
  jumlahPanggil: number;
  dilewati: boolean;
};

export type SesiPapan = {
  sesiId: string;
  kodeAntrean: string;
  dokter: { nama: string; pengganti: boolean };
  jamMulai: string;
  jamSelesai: string;
  status: string;
  berjalan: boolean;
  sedangDipanggil: string | null;
  berikutnya: string | null;
  terdaftar: number;
  rataLayanMenit: number;
  lajur: { belum: Stub[]; menunggu: Stub[]; dipanggil: Stub[]; selesai: Stub[] };
};

export type Papan = { poli: { kode: string; nama: string; lokasi: string | null }; tanggal: string; sesi: SesiPapan[] };

export type Ringkasan = {
  tanggal: string;
  tanggalTeks: string;
  total: {
    terdaftar: number;
    online: number;
    persenOnline: number;
    loket: number;
    bpjs: number;
    umum: number;
    asuransi: number;
    sudahCheckIn: number;
    menunggu: number;
    selesai: number;
    tidakHadir: number;
    rataTungguMenit: number | null;
    kepatuhanTaskIdPersen: number | null;
  };
  perJam: { jam: number; checkIn: number; perkiraan: number }[];
  bebanPoli: { kode: string; nama: string; terdaftar: number; sisaOnline: number; rataTungguMenit: number | null }[];
  perhatian: { tingkat: 'penting' | 'info'; judul: string; ket: string; tautan?: string }[];
};

export type Kandidat = { noRm: string; nama: string; tglLahir: string; tempatLahir: string | null; alamat: string | null; noBpjs: string | null; noHp: string | null };
export type PasienGanda = {
  id: string;
  nama: string;
  nikSamaran: string | null;
  tglLahir: string;
  catatan: string | null;
  akunNoHp: string | null;
  bookingTerdekat: { kodeBooking: string; tanggal: string } | null;
  kandidat: Kandidat[];
};
export type PasienBaru = {
  id: string;
  nama: string;
  nikSamaran: string | null;
  tglLahir: string;
  tempatLahir: string | null;
  alamat: string | null;
  jenisKelamin: string;
  akunNoHp: string | null;
  bookingTerdekat: { kodeBooking: string; tanggal: string; poli: string | null; nomorAntrean: string | null } | null;
};
export type CheckInGagal = { kodeBooking: string; waktu: string; alasan: string; pesan: string };
export type Loket = { ganda: PasienGanda[]; baru: PasienBaru[]; checkInGagal: CheckInGagal[] };

export type HasilCari = {
  kodeBooking: string;
  nama: string;
  noRm: string | null;
  tanggal: string;
  poli: string;
  poliKode: string | null;
  nomorAntrean: string | null;
  status: StatusBooking;
};

export type SlotJadwal = {
  jadwalId: string;
  jamMulai: string;
  jamSelesai: string;
  selesaiTentatif: boolean;
  jenisKlinik: string;
  catatan: string | null;
  sesiId: string | null;
  status: string | null;
  terisi: number;
  kuota: number;
};
export type JadwalMingguan = {
  poli: { kode: string; nama: string };
  senin: string;
  hari: { hari: number; nama: string; tanggal: string }[];
  dokter: { dokter: { id: string; nama: string; spesialisasi: string }; slot: Record<string, SlotJadwal[]> }[];
  cuti: { id: string; dokterId: string; mulai: string; selesai: string; alasan: string }[];
};
export type Terdampak = { jumlah: number; pasien: { kodeBooking: string; nomorAntrean: string | null; nama: string; penjamin: string; tanggal: string; jam: string | null }[] };

// ── Penunjang (T4) ──

export type JenisUnit = 'LAB' | 'RADIOLOGI' | 'MCU' | 'HD' | 'REHAB';

export type StubUnit = {
  kodeBooking: string;
  nomorAntrean: string | null;
  status: StatusBooking;
  nama: string;
  umur: number;
  penjamin: string;
  layanan: string;
  sesiKe: number | null;
  jumlahSesi: number | null;
  checkInPada: string | null;
  selesaiPada: string | null;
  dikonfirmasiPada: string | null;
  menungguBayar: boolean;
  hasil: { id: string; nomor: string; status: 'DRAF' | 'TERVALIDASI' | 'DIKEMBALIKAN' } | null;
  tukar: { id: string; ke: string } | null;
};

export type PapanUnit = {
  jenis: JenisUnit;
  tanggal: string;
  tanggalTeks: string;
  ringkasan: { terjadwal: number; hadir: number; selesai: number; menungguUnggah: number };
  unit: {
    kode: string;
    nama: string;
    modalitas: string | null;
    lokasi: string | null;
    tanpaSlotJam: boolean;
    durasiSlotMenit: number;
    slot: { id: string; jamMulai: string; jamSelesai: string; kapasitas: number; terpakai: number; status: string; booking: StubUnit[] }[];
  }[];
  menungguUnggah: { kodeBooking: string; nomorAntrean: string | null; nama: string; layanan: string; unit: string; selesaiPada: string | null; dikembalikan: string | null }[];
  permintaanTukar: { id: string; kodeBooking: string; nama: string; dari: { tanggal: string; jam: string }; ke: { tanggal: string; jam: string; sisa: number }; alasan: string | null }[];
};

export type NilaiHasil = { nama: string; hasil: string; satuan?: string; rujukan?: string; tanda?: 'TINGGI' | 'RENDAH' | null };

export type AntreanValidasi = {
  jumlah: number;
  hasil: {
    id: string;
    nomor: string;
    judul: string;
    jenis: JenisUnit;
    unit: string;
    kodeBooking: string;
    pasien: { nama: string; umur: number; jenisKelamin: 'L' | 'P' };
    pengantar: string | null;
    diperiksaPada: string | null;
    diunggahPada: string;
    diunggahOleh: string | null;
    nilai: NilaiHasil[] | null;
    luarNormal: number;
    kesan: string | null;
    namaFile: string;
  }[];
};
