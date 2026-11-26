/** Bentuk data dari API (sama dengan apps/web/lib/tipe.ts). */
export type LangkahJejak = { kunci: string; label: string; waktu: string | null; ket: string | null };

export type Pasien = {
  id: string;
  nama: string;
  noRm: string | null;
  nikSamaran: string | null;
  noBpjs: string | null;
  tglLahir: string;
  umur: number;
  jenisKelamin: 'L' | 'P';
  statusVerifikasi: 'BARU' | 'TERVERIFIKASI' | 'GANDA';
  hubungan?: 'DIRI_SENDIRI' | 'ANAK' | 'ORANG_TUA' | 'PASANGAN' | 'LAINNYA';
};

export type Akun = {
  id: string;
  noHp: string;
  nama: string | null;
  email: string | null;
  diblokirSampai: string | null;
  versiPrivasiDisetujui: string | null;
};

export type Poli = {
  id: string;
  kode: string;
  nama: string;
  slug: string;
  lokasi: string | null;
  layanan: string[];
  terimaBpjs: boolean;
  jumlahDokter: number;
};

export type Penjamin = { id: string; kode: string; nama: string; jenis: 'UMUM' | 'BPJS' | 'ASURANSI' | 'PERUSAHAAN' };

export type Rujukan = {
  noRujukan: string;
  jenis: 'RUJUKAN_FKTP' | 'RUJUKAN_RS' | 'SURAT_KONTROL';
  tglRujukan: string;
  tglRencana: string | null;
  berlakuSampai: string;
  masihBerlaku: boolean;
  poliTujuan: string;
  namaPoliTujuan: string;
  diagnosa: string;
  asalFaskes: string;
};

export type InfoBpjs = {
  punyaBpjs: boolean;
  peserta: null | {
    noKartu: string;
    nama: string;
    status: 'AKTIF' | 'TIDAK_AKTIF';
    keteranganStatus: string | null;
    kelas: number;
    jenisPeserta: string;
    faskesTk1: string;
  };
  rujukan: Rujukan[];
};

export type Sesi = {
  sesiId: string;
  tanggal: string;
  hari: string;
  jamMulai: string;
  jamSelesai: string;
  selesaiTentatif: boolean;
  jenisKlinik: 'REGULER' | 'EKSEKUTIF' | 'SUNDAY';
  kodeAntrean: string;
  catatan: string | null;
  dokter: { id: string; nama: string; spesialisasi: string; pengganti: boolean };
  status: string;
  kuota: number;
  kuotaOnline: number;
  terpakai: number;
  sisa: number;
  bisaDipesan: boolean;
  alasan: string | null;
};

export type Ketersediaan = {
  poli: { kode: string; nama: string; lokasi: string | null };
  jenisKuota: 'JKN' | 'NON_JKN';
  dari: string;
  sampai: string;
  sesi: Sesi[];
};

export type StatusBooking =
  | 'MENUNGGU_BAYAR' | 'TERJADWAL' | 'CHECK_IN' | 'DIPANGGIL' | 'DILAYANI' | 'SELESAI' | 'DIBATALKAN' | 'TIDAK_HADIR' | 'KEDALUWARSA';

export type Booking = {
  id: string;
  kodeBooking: string;
  jenis: string;
  status: StatusBooking;
  labelStatus: string;
  tanggal: string;
  tanggalTeks: string;
  hari: string;
  pasien: { id: string; nama: string; noRm: string | null; statusVerifikasi: string };
  penjamin: { kode: string; nama: string; jenis: string };
  noRujukan: string | null;
  noSuratKontrol: string | null;
  noSep: string | null;
  nomorAntrean: string | null;
  urutan: number | null;
  estimasiDilayani: string | null;
  estimasiJam: string | null;
  checkInMulai: string | null;
  layanan: null | {
    poli: { kode: string; nama: string; lokasi: string | null };
    dokter: { id: string; nama: string; spesialisasi: string; pengganti: boolean };
    jenisKlinik: 'REGULER' | 'EKSEKUTIF' | 'SUNDAY';
    labelKlinik: string;
    jamPraktik: string;
  };
  keluhan: string | null;
  jumlahUbah: number;
  alasanBatal: string | null;
  bisaBatal: boolean;
  bisaUbah: boolean;
  batasBatal: string;
  dibuatPada: string;
  riwayat: { ke: StatusBooking; label: string; waktu: string; taskIdBpjs: number | null; catatan: string | null }[];
  penunjang: null | {
    unit: { kode: string; nama: string; jenis: JenisUnit; lokasi: string | null };
    nama: string;
    jam: string | null;
    jamBuka: string;
    tanpaSlotJam: boolean;
    item: { kode: string; nama: string; harga: number; puasaJam: number | null; persiapan: string | null }[];
    paketMcu: { kode: string; nama: string; persiapan: string | null } | null;
    terapi: { paketId: string; sesiKe: number | null; jumlahSesi: number } | null;
    dikonfirmasiPada: string | null;
  };
  totalBiaya: number | null;
  pembayaran: null | {
    status: 'MENUNGGU' | 'BERHASIL' | 'GAGAL' | 'KEDALUWARSA' | 'REFUND';
    jumlah: number;
    metode: string | null;
    kodeBayar: string | null;
    kedaluwarsaPada: string;
    dibayarPada: string | null;
  };
  jejak: LangkahJejak[] | null;
  hasilId: string | null;
  hasil: { nomor: string; judul: string; status: string } | null;
  antrean?: null | {
    hariIni: boolean;
    sedangDipanggil: string | null;
    nomorAnda: string | null;
    antreanDiDepan: number;
    giliranAnda: boolean;
    perkiraanMenit: number;
  };
};

export type Notifikasi = {
  id: string;
  judul: string;
  isi: string;
  templateKode: string | null;
  bookingId: string | null;
  dibacaPada: string | null;
  dibuatPada: string;
};

// ── Penunjang (T4) ──

export type JenisUnit = 'LAB' | 'RADIOLOGI' | 'HD' | 'MCU' | 'REHAB';

export type LayananPenunjang = {
  kode: string;
  nama: string;
  kategori: string | null;
  harga: number;
  butuhPengantar: boolean;
  puasaJam: number | null;
  persiapan: string | null;
  durasiMenit: number;
  estimasiHasil: string | null;
  syaratGinjal: boolean;
};

export type Katalog = {
  unit: {
    kode: string;
    nama: string;
    jenis: JenisUnit;
    modalitas: string | null;
    lokasi: string | null;
    jamBuka: string;
    jamTutup: string;
    durasiSlotMenit: number;
    tanpaSlotJam: boolean;
    layanan: LayananPenunjang[];
  }[];
  paketMcu: { kode: string; nama: string; deskripsi: string | null; harga: number; persiapan: string | null; item: string[] }[];
};

export type SlotPenunjang = {
  id: string;
  tanggal: string;
  hari: string;
  jamMulai: string;
  jamSelesai: string;
  sisa: number;
  kapasitas: number;
  bisaDipesan: boolean;
  alasan: string | null;
};
export type DaftarSlot = {
  unit: { kode: string; nama: string; jenis: JenisUnit; lokasi: string | null; tanpaSlotJam: boolean; durasiSlotMenit: number };
  slot: SlotPenunjang[];
};

export type OrderDokter = {
  id: string;
  pasien: { id: string; nama: string };
  layanan: { kode: string; nama: string };
  unit: { kode: string; nama: string; jenis: JenisUnit };
  dokter: string;
  poli: string | null;
  catatanKlinis: string | null;
  tanggal: string;
};

export type HasilRingkas = {
  kodeBooking: string;
  jenis: string;
  pasien: { id: string; nama: string };
  judul: string;
  nomorHasil: string | null;
  unit: string | null;
  tanggal: string;
  tahap: number;
  labelTahap: 'terjadwal' | 'diproses' | 'divalidasi' | 'terbit';
  hasilId: string | null;
};

export type NilaiHasil = { nama: string; hasil: string; satuan?: string; rujukan?: string; tanda?: 'TINGGI' | 'RENDAH' | null };
export type HasilDetail = {
  id: string;
  nomor: string;
  judul: string;
  kodeBooking: string;
  jenis: string;
  pasien: { nama: string };
  unit: string | null;
  tanggalPemeriksaan: string;
  nilai: NilaiHasil[];
  kesan: string | null;
  catatanDokter: string | null;
  diunggahOleh: string | null;
  divalidasiOleh: string | null;
  divalidasiPada: string | null;
  terbitPada: string | null;
  namaFile: string;
};

export type JadwalHd = {
  pasien: { id: string; nama: string };
  hari: number[];
  namaHari: string[];
  shift: 'PAGI' | 'SIANG' | 'SORE';
  jamShift: string;
  mesin: string | null;
  lokasi: string | null;
  bulanIni: { selesai: number; total: number };
  mendatang: { kodeBooking: string; tanggal: string; hari: string; jam: string; status: StatusBooking; dikonfirmasiPada: string | null; tukar: { tanggal: string; jam: string; status: string } | null }[];
};

export type PaketTerapi = {
  id: string;
  pasien: { id: string; nama: string };
  layanan: { kode: string; nama: string; durasiMenit: number };
  unit: { kode: string; lokasi: string | null };
  dokter: string | null;
  jumlahSesi: number;
  selesai: number;
  berlakuSampai: string | null;
  sesi: { sesiKe: number | null; kodeBooking: string; tanggal: string; jam: string | null; status: StatusBooking }[];
};
