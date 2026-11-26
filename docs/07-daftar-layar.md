# 07 — Daftar Layar

Web pasien dan app mobile memiliki layar yang sama (tata letak disesuaikan).
Kolom **Demo** menandai layar yang wajib tampil saat presentasi.

## 1. App & web pasien

| # | Layar | Isi utama | Demo |
|---|---|---|---|
| P1 | Splash / onboarding | Logo, 3 slide manfaat | ✓ |
| P2 | Masuk | Nomor HP → OTP | ✓ |
| P3 | Persetujuan privasi | Ringkasan + centang setuju | |
| P4 | Hubungkan pasien | Pernah berobat? cari No. RM/NIK/BPJS + tgl lahir | ✓ |
| P5 | Data pasien baru | Form identitas + unggah KTP | |
| P6 | Beranda | Sapaan, tiket aktif terdekat, menu: Poli, Lab, Radiologi, MCU, HD, Rehab, IGD, Rawat Inap | ✓ |
| P7 | Daftar poli | Grid 18 poli + cari | ✓ |
| P8 | Daftar dokter | Foto, nama, jadwal ringkas, badge Eksekutif/Sunday | ✓ |
| P9 | Profil & jadwal dokter | Jadwal mingguan, kalender tanggal tersedia | |
| P10 | Pilih penjamin | Umum / BPJS / Asuransi | ✓ |
| P11 | BPJS: rujukan | Status peserta, daftar rujukan/surat kontrol | ✓ |
| P12 | Pilih tanggal & sesi | Kalender + sisa kuota per sesi | ✓ |
| P13 | Ringkasan booking | Detail + keluhan + konfirmasi | ✓ |
| P14 | Pembayaran | Metode (simulasi QRIS/VA), hitung mundur | |
| P15 | Booking berhasil | Kode booking, QR, nomor antrean, estimasi jam | ✓ |
| P16 | Tiket saya | Daftar booking aktif & lampau | ✓ |
| P17 | Detail tiket / antrean live | QR, status, "sedang dipanggil PD-009, Anda PD-012", estimasi | ✓ |
| P18 | Batal / ubah jadwal | Alasan, pilih jadwal baru | |
| P19 | MCU: daftar paket | Kartu paket + harga | ✓ |
| P20 | MCU: detail paket | Isi pemeriksaan, persiapan, pilih tanggal | ✓ |
| P21 | Lab | APS (pilih pemeriksaan) / dengan pengantar | ✓ |
| P22 | Radiologi & CT | Modalitas, unggah pengantar, slot jam, persiapan | ✓ |
| P23 | Hemodialisa | Jadwal rutin, konfirmasi hadir, ajukan tukar | |
| P24 | Rehab medik | Paket sesi, pilih jadwal sesi berikutnya | |
| P25 | Hasil pemeriksaan | Daftar hasil lab/radiologi/MCU, buka PDF | ✓ |
| P26 | Riwayat kunjungan | Timeline kunjungan | |
| P27 | Keluarga | Daftar anggota, tambah anggota | ✓ |
| P28 | Notifikasi | Kotak masuk notifikasi | ✓ |
| P29 | Info RS | IGD (telepon/WA SPGDT), rawat inap (ketersediaan kamar), lokasi, kontak | |
| P30 | Profil & pengaturan | Data akun, bahasa, keluar | |
| P31 | Survei | Bintang 1–5 + komentar | |

## 2. Web admin

| # | Layar | Peran | Demo |
|---|---|---|---|
| A1 | Login petugas | Semua | ✓ |
| A2 | Dashboard hari ini | Admisi, manajemen | ✓ |
| A3 | Daftar booking + filter | Admisi | ✓ |
| A4 | Detail booking + riwayat status | Admisi | ✓ |
| A5 | Pendaftaran di loket (walk-in) | Admisi | |
| A6 | Verifikasi pasien baru / pasien ganda | Admisi, rekam medis | ✓ |
| A7 | Antrean loket admisi (panggil) | Admisi | |
| A8 | Antrean poli (panggil, layani, selesai) | Perawat poli | ✓ |
| A9 | Master poli | Admin | |
| A10 | Master dokter | Admin | |
| A11 | Jadwal praktik & kuota | Admin | ✓ |
| A12 | Cuti dokter | Admin | ✓ |
| A13 | Penunjang: antrean & jadwal per unit | Petugas penunjang | ✓ |
| A14 | Penunjang: unggah & validasi hasil | Petugas penunjang | ✓ |
| A15 | Jadwal hemodialisa pasien | Petugas HD | |
| A16 | Paket MCU | Admin | |
| A17 | Template notifikasi + log | Admin | |
| A18 | Laporan | Manajemen | ✓ |
| A19 | Pengguna & peran | Admin | |
| A20 | Audit log | Admin | |
| A21 | Status integrasi | Admin, IT | ✓ |
| A22 | Pengaturan aturan bisnis | Admin | |
| A23 | **Kotak Masuk WA Simulasi** | Khusus demo | ✓ |

## 3. Kiosk (`/kiosk`, layar sentuh, layar penuh)

| # | Layar |
|---|---|
| K1 | Siaga: "Scan QR atau ketik kode booking" |
| K2 | Data booking + tombol "Check-in" |
| K3 | Berhasil: nomor antrean besar + lokasi poli (+ info SEP untuk BPJS) |
| K4 | Gagal/di luar jendela waktu → arahkan ke loket |

## 4. Display antrean (`/display/<area>`, TV)

| # | Layar |
|---|---|
| D1 | Nomor sedang dipanggil (besar) + tujuan, 4–6 nomor berikutnya per poli, teks berjalan, jam |

## 5. Arah desain

- Warna dari identitas RS: navy `#1C3968` (utama), koral `#F37A74` (aksen/tombol penting), putih.
- Font: Manrope (sama dengan website).
- Huruf minimal 16px di app pasien; tombol besar; maksimal satu keputusan per layar dalam alur booking.
- Tanda **"MODE DEMO"** kecil di pojok semua aplikasi agar tidak disangka sistem produksi.
