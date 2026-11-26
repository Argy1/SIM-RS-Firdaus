/** Penjamin, aturan bisnis, template notifikasi, kamar, dan hari libur. */

type JenisPenjaminSeed = 'UMUM' | 'BPJS' | 'ASURANSI' | 'PERUSAHAAN';

/** Rekanan dari poster "Daftar Asuransi Kerja Sama" di rsfirdaus.com/rekanan-asuransi (24 November 2026). */
const REKANAN = [
  'AdMedika', 'Fullerton Health', 'BNI Life', 'BCA Life', 'Sinarmas', 'Alodokter', 'Avrist',
  'Global Excel', 'CAR Life Insurance', 'Garda Medika', 'Owlexa Healthcare', 'Asuransi MAG', 'Rey',
  'BRI Life', 'Reliance Insurance', 'ISOmedik', 'Traveloka', 'DocDoc', 'Jasa Raharja', 'Halodoc',
  'AXA', 'Medilink', 'Prudential', 'BPJS Ketenagakerjaan',
];

export const PENJAMIN: { kode: string; nama: string; jenis: JenisPenjaminSeed }[] = [
  { kode: 'UMUM', nama: 'Umum (bayar sendiri)', jenis: 'UMUM' },
  { kode: 'BPJS', nama: 'BPJS Kesehatan', jenis: 'BPJS' },
  ...REKANAN.map((nama) => ({
    kode: nama.toUpperCase().replace(/[^A-Z0-9]+/g, '-'),
    nama,
    jenis: 'ASURANSI' as const,
  })),
  { kode: 'PERUSAHAAN', nama: 'Perusahaan rekanan (kontrak kerja sama)', jenis: 'PERUSAHAAN' },
];

/** Aturan bisnis default (docs/03-aturan-bisnis.md). Bisa diubah admin dari web. */
export const PENGATURAN: { kunci: string; nilai: unknown; keterangan: string }[] = [
  { kunci: 'booking.hari_ke_depan', nilai: 30, keterangan: 'Pendaftaran dibuka paling jauh H-30' },
  { kunci: 'booking.tutup_menit_sebelum_selesai', nilai: 60, keterangan: 'Pendaftaran hari H ditutup 60 menit sebelum sesi berakhir' },
  { kunci: 'booking.maks_aktif_per_pasien', nilai: 3, keterangan: 'Maksimal booking aktif per pasien' },
  { kunci: 'booking.maks_per_poli_per_hari', nilai: 1, keterangan: 'Maksimal booking per pasien per poli per hari' },
  { kunci: 'kuota.persen_online_default', nilai: 70, keterangan: 'Persentase kuota sesi yang dibuka untuk online' },
  { kunci: 'kuota.maks_per_sesi', nilai: 30, keterangan: 'Batas kuota per sesi dokter (B3)' },
  { kunci: 'kuota.porsi_jkn_persen', nilai: 65, keterangan: 'Porsi kuota JKN dari total kuota sesi reguler' },
  { kunci: 'antrean.durasi_rata_menit', nilai: 10, keterangan: 'Rata-rata durasi layanan dokter untuk estimasi jam' },
  { kunci: 'antrean.sisip_setelah_nomor', nilai: 3, keterangan: 'Pasien terlambat disisipkan setelah 3 nomor berikutnya' },
  { kunci: 'antrean.maks_panggil', nilai: 3, keterangan: 'Setelah dipanggil 3 kali tidak ada → tidak hadir' },
  { kunci: 'checkin.buka_menit_sebelum', nilai: 60, keterangan: 'Check-in dibuka 60 menit sebelum estimasi jam layanan' },
  { kunci: 'pengingat.jam_h1', nilai: 19, keterangan: 'Pengingat H-1 dan konfirmasi hadir HD dikirim pukul 19.00 sehari sebelumnya' },
  { kunci: 'pengingat.jam_tenang_mulai', nilai: 21, keterangan: 'Jam tenang mulai pukul 21.00: pengingat yang jatuh tempo digeser ke pagi' },
  { kunci: 'pengingat.jam_tenang_selesai', nilai: 6, keterangan: 'Jam tenang selesai pukul 06.00' },
  { kunci: 'batal.min_jam_sebelum', nilai: 2, keterangan: 'Batal oleh pasien paling lambat 2 jam sebelum jadwal' },
  { kunci: 'ubah.maks_kali', nilai: 2, keterangan: 'Ubah jadwal maksimal 2 kali per booking' },
  { kunci: 'bayar.batas_menit', nilai: 30, keterangan: 'Batas waktu pembayaran online sebelum kedaluwarsa' },
  { kunci: 'sanksi.maks_tidak_hadir', nilai: 3, keterangan: 'Jumlah tidak hadir dalam periode sebelum diblok' },
  { kunci: 'sanksi.periode_hari', nilai: 30, keterangan: 'Periode hitung tidak hadir (hari)' },
  { kunci: 'sanksi.blok_hari', nilai: 14, keterangan: 'Lama blok booking online (hari)' },
  { kunci: 'bpjs.rujukan_berlaku_hari', nilai: 90, keterangan: 'Masa berlaku rujukan FKTP' },
  { kunci: 'otp.berlaku_menit', nilai: 5, keterangan: 'Masa berlaku kode OTP' },
  { kunci: 'otp.maks_percobaan', nilai: 5, keterangan: 'Maksimal salah memasukkan OTP' },
  { kunci: 'klinik.bpjs_eksekutif', nilai: false, keterangan: 'Poli Eksekutif & Sunday Clinic menerima BPJS (B4: tidak)' },
];

/** Template pesan. Variabel ditulis {nama_variabel}. */
export const TEMPLATE_NOTIFIKASI: { kode: string; judul: string; isi: string }[] = [
  {
    kode: 'OTP',
    judul: 'Kode masuk',
    isi: '{kode_otp} adalah kode masuk Firdaus Care Anda. Berlaku {menit} menit. Jangan berikan kode ini kepada siapa pun, termasuk petugas RS.',
  },
  {
    kode: 'BOOKING_BERHASIL',
    judul: 'Pendaftaran berhasil',
    isi: 'Halo {nama}, pendaftaran Anda di {layanan} bersama {dokter} pada {tanggal} berhasil.\nKode booking: *{kode_booking}*\nNomor antrean: *{nomor_antrean}* (perkiraan dilayani pukul {estimasi}).\nSilakan check-in di kiosk mulai {jam_checkin}.',
  },
  {
    kode: 'MENUNGGU_BAYAR',
    judul: 'Selesaikan pembayaran',
    isi: 'Halo {nama}, selesaikan pembayaran {jumlah} untuk {layanan} sebelum pukul {batas_bayar}. Kode booking: {kode_booking}.',
  },
  {
    kode: 'PENGINGAT_H1',
    judul: 'Pengingat jadwal besok',
    isi: 'Halo {nama}, besok {tanggal} Anda terjadwal di {layanan} ({dokter}). Nomor antrean {nomor_antrean}, perkiraan pukul {estimasi}. {persiapan}',
  },
  {
    kode: 'PENGINGAT_H0',
    judul: 'Jadwal hari ini',
    isi: 'Halo {nama}, hari ini Anda terjadwal di {layanan} pukul {estimasi}. Check-in di kiosk lantai 1 mulai {jam_checkin}.',
  },
  {
    kode: 'PERSIAPAN_PUASA',
    judul: 'Persiapan pemeriksaan besok',
    isi: 'Halo {nama}, untuk {layanan} besok {tanggal} pukul {jam}, mohon puasa mulai pukul {mulai_puasa}. Minum air putih tetap boleh.',
  },
  {
    kode: 'BATAS_BAYAR',
    judul: 'Batas bayar 10 menit lagi',
    isi: 'Halo {nama}, pembayaran {jumlah} untuk {layanan} berakhir pukul {batas_bayar}. Setelah itu booking {kode_booking} dibatalkan otomatis.',
  },
  {
    kode: 'BAYAR_KEDALUWARSA',
    judul: 'Batas bayar lewat',
    isi: 'Booking {kode_booking} untuk {layanan} dibatalkan karena pembayaran belum diterima sampai pukul {batas_bayar}. Silakan daftar ulang bila masih diperlukan.',
  },
  {
    kode: 'KONFIRMASI_HD',
    judul: 'Konfirmasi hadir hemodialisa',
    isi: 'Halo {nama}, besok {tanggal} pukul {jam} jadwal hemodialisa Anda ({shift}). Mohon konfirmasi hadir di aplikasi Firdaus Care, atau ajukan tukar jadwal bila berhalangan.',
  },
  {
    kode: 'GILIRAN_DEKAT',
    judul: 'Giliran Anda sebentar lagi',
    isi: '{nama}, 3 nomor lagi giliran Anda ({nomor_antrean}) di {layanan}. Mohon bersiap di depan ruang {lokasi}.',
  },
  {
    kode: 'DIPANGGIL',
    judul: 'Giliran Anda',
    isi: 'Nomor {nomor_antrean} dipanggil. Silakan menuju {lokasi}.',
  },
  {
    kode: 'DOKTER_CUTI',
    judul: 'Perubahan jadwal dokter',
    isi: 'Mohon maaf {nama}, {dokter} berhalangan praktik pada {tanggal}. Booking {kode_booking} dibatalkan otomatis. Pilih jadwal pengganti di aplikasi Firdaus Care.',
  },
  {
    kode: 'BOOKING_BATAL',
    judul: 'Booking dibatalkan',
    isi: 'Booking {kode_booking} untuk {layanan} pada {tanggal} telah dibatalkan. {keterangan_refund}',
  },
  {
    kode: 'HASIL_TERBIT',
    judul: 'Hasil pemeriksaan tersedia',
    isi: 'Halo {nama}, hasil {pemeriksaan} Anda sudah tersedia di aplikasi Firdaus Care, menu Hasil.',
  },
  {
    kode: 'PEMBAYARAN_BERHASIL',
    judul: 'Pembayaran diterima',
    isi: 'Pembayaran {jumlah} untuk booking {kode_booking} telah kami terima. Terima kasih.',
  },
  {
    kode: 'BOOKING_PENUNJANG',
    judul: 'Pendaftaran berhasil',
    isi: 'Halo {nama}, pendaftaran {layanan} pada {tanggal} pukul {jam} berhasil.\nKode booking: *{kode_booking}*, nomor antrean *{nomor_antrean}*.\nLokasi: {lokasi}. {persiapan}',
  },
  {
    kode: 'JADWAL_DIUBAH',
    judul: 'Jadwal diubah',
    isi: 'Halo {nama}, permintaan tukar jadwal {layanan} disetujui. Jadwal baru: {tanggal} pukul {jam}. Kode booking {kode_booking}.',
  },
];

export const KELAS_KAMAR = [
  { kode: 'VIP', nama: 'VIP', fasilitas: ['1 tempat tidur', 'Sofa bed penunggu', 'TV', 'Kulkas', 'Kamar mandi dalam'], totalBed: 8, terisi: 5, tarifMulai: 1500000 },
  { kode: 'K1', nama: 'Kelas 1', fasilitas: ['2 tempat tidur', 'TV', 'Kamar mandi dalam'], totalBed: 16, terisi: 11, tarifMulai: 900000 },
  { kode: 'K2', nama: 'Kelas 2', fasilitas: ['3–4 tempat tidur', 'Kamar mandi dalam'], totalBed: 24, terisi: 20, tarifMulai: 600000 },
  { kode: 'K3', nama: 'Kelas 3', fasilitas: ['5–6 tempat tidur', 'Kamar mandi dalam'], totalBed: 36, terisi: 33, tarifMulai: 350000 },
  { kode: 'ICU', nama: 'ICU', fasilitas: ['Pemantauan 24 jam'], totalBed: 6, terisi: 4, tarifMulai: null },
  { kode: 'PERINA', nama: 'Perinatologi', fasilitas: ['Inkubator', 'Pemantauan bayi'], totalBed: 6, terisi: 2, tarifMulai: null },
];

/** Libur nasional sekitar masa demo (hari layanan rawat jalan tutup, IGD tetap buka). */
export const HARI_LIBUR = [
  { tanggal: '2026-12-25', keterangan: 'Hari Raya Natal' },
  { tanggal: '2027-01-01', keterangan: 'Tahun Baru 2027 Masehi' },
];
