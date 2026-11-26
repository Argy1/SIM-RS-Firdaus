# 02 — Kebutuhan & Fitur

## 1. Pengguna (aktor)

| Aktor | Aplikasi | Kebutuhan utama |
|---|---|---|
| Pasien / keluarga | App mobile, web pasien | Daftar, lihat antrean, hasil, riwayat |
| Petugas admisi/pendaftaran | Web admin | Verifikasi pasien baru, check-in, kelola booking |
| Perawat poli | Web admin (layar poli) | Panggil pasien, ubah status layanan |
| Petugas penunjang (lab, radiologi, HD, MCU) | Web admin | Jadwal & antrean penunjang, unggah hasil |
| Admin sistem / IT | Web admin | Master data, jadwal dokter, kuota, user & hak akses |
| Manajemen | Web admin (laporan) | Statistik kunjungan, waktu tunggu, no-show |
| Kiosk / APM | Layar sentuh di lobi | Check-in mandiri dengan QR / kode booking |
| Display antrean | TV di ruang tunggu | Nomor yang sedang dipanggil + suara |

Prioritas: **W** = wajib ada di prototipe, **S** = sebaiknya ada, **N** = nanti (fase produksi).

## 2. Aplikasi pasien (mobile + web, fitur sama)

### Akun
| Fitur | Prio |
|---|---|
| Daftar/login dengan nomor HP + OTP | W |
| Profil pasien utama + **anggota keluarga** (anak, orang tua) | W |
| Hubungkan ke pasien lama: cari No. RM / NIK / No. BPJS + verifikasi tanggal lahir | W |
| Pasien baru: isi identitas lengkap, unggah KTP | W |
| Persetujuan kebijakan privasi (UU PDP) saat daftar | W |
| Hapus akun & unduh data pribadi | N |

### Rawat jalan (poli)
| Fitur | Prio |
|---|---|
| Daftar poli, cari dokter, lihat jadwal mingguan | W |
| Pilih penjamin: Umum / BPJS / Asuransi | W |
| BPJS: cek kepesertaan + pilih rujukan aktif (simulasi VClaim) | W |
| BPJS kontrol: pakai surat kontrol | S |
| Pilih tanggal & sesi, lihat **sisa kuota** | W |
| Poli Eksekutif dan Sunday Clinic sebagai pilihan jenis layanan | S |
| Ringkasan + konfirmasi → **kode booking & QR** | W |
| Bayar di muka untuk pasien umum (simulasi) | S |
| Batal / ubah jadwal (dengan batas waktu) | W |

### Penunjang
| Fitur | Prio |
|---|---|
| **MCU**: lihat paket & harga, pilih tanggal, bayar, instruksi persiapan (puasa) | W |
| **Laboratorium**: daftar atas permintaan sendiri (paket) atau dengan surat pengantar (unggah) | W |
| **Radiologi & CT Scan**: pilih modalitas (Rontgen/USG/CT), unggah pengantar, slot jam, instruksi persiapan | W |
| **Hemodialisa**: lihat jadwal rutin (hari & shift), konfirmasi hadir, ajukan tukar jadwal | S |
| **Rehabilitasi medik**: paket sesi terapi berulang (mis. 8 sesi) | S |
| Order penunjang dari dokter poli muncul otomatis di app ("Anda dijadwalkan cek lab") | S |
| Info **Rawat Inap**: ketersediaan kamar per kelas (simulasi) | S |
| Info **IGD**: tombol telepon/WA SPGDT, bukan booking | W |
| Info **VK**: kontak & pra-registrasi persalinan | N |

### Saat hari kunjungan
| Fitur | Prio |
|---|---|
| Tiket digital: QR, nomor antrean, lokasi poli/lantai | W |
| Check-in: scan QR di kiosk atau check-in dari HP saat di area RS | W |
| **Antrean realtime**: nomor yang sedang dipanggil, sisa antrean, estimasi | W |
| Notifikasi "giliran Anda sebentar lagi" | W |
| Survei kepuasan setelah selesai | S |

### Setelah kunjungan
| Fitur | Prio |
|---|---|
| Riwayat kunjungan | W |
| **Hasil lab / radiologi / MCU** (PDF), terbit setelah divalidasi petugas | W |
| Resep & tagihan | N |

### Notifikasi (WhatsApp + push)
| Kejadian | Prio |
|---|---|
| Booking berhasil (berisi kode booking) | W |
| Pengingat H-1 dan 2 jam sebelum jadwal | W |
| Dokter cuti/terlambat + tawaran pindah jadwal | W |
| Giliran sudah dekat (3 nomor lagi) | W |
| Hasil penunjang sudah tersedia | W |
| Pembayaran berhasil / kedaluwarsa | S |

## 3. Web admin (petugas)

| Modul | Isi | Prio |
|---|---|---|
| Dashboard | Ringkasan hari ini: booking, check-in, antrean per poli, no-show | W |
| Master data | Poli, dokter, ruang/lokasi, layanan penunjang, paket MCU, hari libur | W |
| Jadwal dokter | Jadwal mingguan, kuota per sesi (JKN & non-JKN), jadwal pengganti | W |
| Cuti/izin dokter | Input cuti → sistem otomatis memberi tahu pasien terdampak | W |
| Booking | Cari, lihat detail, check-in manual, batal, daftar langsung di loket (walk-in) | W |
| Verifikasi pasien baru | Cek KTP/identitas, buat/cocokkan No. RM, tangani pasien ganda | W |
| Antrean | Panggil berikutnya, panggil ulang, lewati, selesai, pindah loket | W |
| Penunjang | Antrean lab/radiologi/HD/MCU, unggah & validasi hasil | W |
| Notifikasi | Template pesan, log pengiriman | S |
| Laporan | Kunjungan per poli/dokter/penjamin, waktu tunggu, no-show, sumber pendaftaran | W |
| Pengguna & hak akses | Akun petugas, peran (RBAC) | W |
| Audit log | Siapa melihat/mengubah data pasien | S |
| Status integrasi | Status setiap adapter: simulasi/asli, terakhir sukses, error | W |

## 4. Kiosk check-in (APM)

- Scan QR atau ketik kode booking → tampil data booking → konfirmasi check-in → cetak/ tampil nomor antrean.
- Untuk pasien BPJS: tampilkan bahwa SEP dibuat (simulasi).
- Tanpa booking: arahkan ke loket.

## 5. Display antrean (TV)

- Per area: nomor yang sedang dipanggil + tujuan (loket/poli), daftar berikutnya.
- Suara panggilan (text-to-speech bahasa Indonesia).
- Teks berjalan informasi RS.

## 6. Kebutuhan non-fungsional

| Aspek | Kebutuhan |
|---|---|
| Kemudahan | Bisa dipakai lansia: huruf besar, langkah sedikit, bahasa sederhana |
| Responsif | Web pasien nyaman di HP (mayoritas pengguna dari HP) |
| Kinerja | Halaman utama < 2 detik; tahan lonjakan saat kuota dibuka |
| Ketersediaan | Kiosk dan admin tetap jalan bila BPJS/SIMRS sedang gangguan (antrikan & kirim ulang) |
| Keamanan | HTTPS, OTP, token sesi, hak akses per peran, dokumen pribadi tidak publik |
| Privasi | Consent, data minimal, data kesehatan tidak dikirim lewat WA (hanya pemberitahuan) |
| Bahasa | Bahasa Indonesia (Inggris opsional, fase lanjut) |
