# 08 — Rencana Kerja & Skenario Demo

## 0. Jadwal menuju presentasi (±Selasa, 1 Desember 2026)

Target 7 hari, **tetapi kualitas lebih penting daripada tanggal**. Jika butuh waktu lebih, jadwal digeser.
Hasil setiap tahap Anda coba dulu dan beri masukan sebelum lanjut.

**Gerbang desain:** sebelum desain tampilan dimulai (awal T2), arah desain diajukan dulu ke Anda dan baru
dikerjakan setelah disetujui. Isinya: contoh layar, warna, tipografi, komponen.

| Hari | Tanggal | Tahap | Hasil |
|---|---|---|---|
| 1 | Sel, 24 Nov | T0 Fondasi | Database + seed data (poli, dokter, jadwal asli, paket MCU, pasien fiktif) |
| 2 | Rab, 25 Nov | T1 Backend inti | API login OTP, jadwal, booking + kuota, adapter simulasi |
| 3 | Kam, 26 Nov | T2 App/web pasien | Daftar poli Umum & BPJS sampai tiket + QR |
| 4 | Jum, 27 Nov | T3 Admin & antrean | Dashboard, verifikasi, cuti dokter, kiosk, display TV bersuara |
| 5 | Sab, 28 Nov | T4 Penunjang | MCU + bayar simulasi, lab, radiologi, unggah hasil PDF (HD & rehab versi ringkas) |
| 6 | Min, 29 Nov | T5 + T6 | APK Android, notifikasi, Kotak Masuk WA Simulasi, laporan, Status Integrasi |
| 7 | Sen, 30 Nov | T7 Polesan | Deploy online, data demo rapi, gladi naskah demo, video cadangan |

**Prioritas:** layar bertanda ✓ Demo di [07-daftar-layar.md](07-daftar-layar.md) wajib selesai.
Layar lain dikerjakan bila waktu cukup, dan bila belum ada akan tampil "Segera hadir".

**Penyesuaian supaya muat dalam 1 minggu:**

1. **Web pasien (Next.js) dan APK (Expo) tetap terpisah** sesuai pilihan Anda.
   - Supaya cepat, keduanya memakai paket bersama `packages/shared` untuk API client, validasi, tipe data, dan warna/teks.
   - Di APK, layar ✓ Demo dibuat lengkap. Layar lain boleh membuka web pasien.
2. **Redis/BullMQ ditunda.** Pengingat terjadwal memakai penjadwal sederhana di dalam API. Saat deploy,
   layanan yang perlu dijalankan jadi lebih sedikit.
3. **Deploy online:**
   - API + PostgreSQL di Railway (atau Render)
   - web admin dan web pasien di Vercel
   - APK lewat EAS Build (Expo)
   - Anda perlu akun gratis GitHub, Vercel, Railway, dan Expo. Akun dibuat sendiri oleh Anda.

## 1. Urutan pembangunan prototipe

Setiap tahap diakhiri dengan sesuatu yang **bisa dicoba**. Anda meninjau di akhir tiap tahap
sebelum lanjut.

| Tahap | Isi | Hasil yang bisa dicoba |
|---|---|---|
| **T0. Fondasi** ✅ | Monorepo, Docker (PostgreSQL), skema database, seed data (18 poli, dokter & jadwal dari website, paket MCU, pasien dummy, peserta BPJS contoh) | `pnpm dev` jalan; data terlihat di database |
| **T1. Backend inti** ✅ | Auth OTP & petugas, pasien/keluarga, jadwal & sesi, booking + kuota + state machine, adapter simulasi | API bisa dicoba lewat dokumentasi Swagger |
| **T2. Web pasien** ✅ | Login, beranda, alur daftar poli (umum & BPJS), tiket + QR, batal/ubah | Bisa daftar poli dari browser HP |
| **T3. Admin + antrean** ✅ | Dashboard, booking, verifikasi, jadwal & cuti, layar antrean poli, kiosk, display TV, realtime | Simulasi satu hari: daftar → check-in kiosk → dipanggil di TV |
| **T4. Penunjang** ✅ | Lab, radiologi/CT, MCU (+ bayar simulasi), HD, rehab, unggah & validasi hasil | Daftar MCU, hasil PDF muncul di akun pasien |
| **T5. App mobile** ✅ | Expo app dengan semua 31 layar pasien, antrean menempel di layar kunci, 4 saluran push, tema terang/gelap | APK Android (Expo Go tidak bisa dipakai karena ada modul native) |
| **T6. Notifikasi & laporan** ✅ | Pengingat terjadwal (6 jenis) + kirim sekarang (demo), Kotak Masuk WA demo per pasien dengan jejak push, laporan manajemen 7/30 hari + CSV + cetak PDF, Status Integrasi dengan simulasi gangguan, kirim ulang, uji koneksi, dan tugas terjadwal | Grafik laporan, pesan WA simulasi |
| **T7. Polesan & demo** | Desain akhir, data demo yang realistis, tes alur utama, deploy demo (opsional), naskah demo | Siap presentasi |

## 2. Skenario demo presentasi (± 15 menit)

Disiapkan 3 perangkat: laptop (admin), HP (app pasien), dan layar/TV atau tab kedua (display + kiosk).

1. **Masalah** (1 menit) — antrean loket, pasien tidak tahu jadwal & giliran.
2. **Pasien BPJS daftar dari HP** (3 menit) — login OTP → pilih anggota keluarga → BPJS → rujukan aktif
   → Poli Penyakit Dalam → dokter → sisa kuota → kode booking + QR. Tunjukkan WA simulasi masuk.
3. **Kasus gagal yang ditangani** (1 menit) — peserta BPJS tidak aktif → pesan jelas + tawaran daftar umum.
4. **Hari H** (3 menit) — scan QR di kiosk → nomor antrean → perawat klik "Panggil" di admin →
   TV menampilkan dan menyuarakan nomor → app pasien berubah "Giliran Anda".
5. **Dokter cuti** (1 menit) — admin input cuti → pasien terdampak langsung dapat notifikasi + tawaran pindah.
6. **Penunjang** (3 menit) — daftar MCU + bayar simulasi; petugas lab unggah & validasi hasil →
   hasil PDF muncul di app.
7. **Manajemen** (2 menit) — dashboard & laporan (kunjungan, waktu tunggu, no-show), halaman Status
   Integrasi (SIMRS/BPJS/SATUSEHAT siap disambungkan).
8. **Langkah berikutnya** (1 menit) — apa yang dibutuhkan untuk produksi (bagian 3).

## 3. Yang dibutuhkan RS setelah ACC (menuju produksi)

| No | Kebutuhan | Pihak |
|---|---|---|
| 1 | Nama vendor SIMRS + akses API/database, dokumen teknis | IT RS, vendor SIMRS |
| 2 | Kredensial **BPJS VClaim & Antrean RS** (development lalu produksi): cons-id, secret key, user key; whitelist IP server | Bagian BPJS/casemix RS + BPJS cabang |
| 3 | Akun **SATUSEHAT** (organization ID, client ID/secret) — sandbox dulu | IT RS |
| 4 | Akun payment gateway atas nama badan usaha (PT Prisindo Mitra Utama) | Keuangan |
| 5 | WhatsApp Business Platform: verifikasi Meta Business, nomor khusus, template pesan disetujui | Humas/IT |
| 6 | Akun developer **Google Play (US$25)** dan **Apple (US$99/tahun)** atas nama organisasi | Manajemen |
| 7 | Server/hosting di Indonesia, domain (mis. `daftar.rsfirdaus.com`) | IT RS |
| 8 | Kebijakan privasi, penunjukan petugas pelindungan data, pendaftaran PSE Komdigi | Legal/manajemen |
| 9 | SOP baru admisi, pelatihan petugas, perangkat kiosk & TV | Admisi, IT |
| 10 | Uji coba terbatas (pilot) di 1–2 poli sebelum semua poli | Manajemen |

## 4. Perkiraan fase produksi (setelah ACC)

| Fase | Isi |
|---|---|
| Integrasi | Ganti adapter simulasi → asli, satu per satu (SIMRS → VClaim → Antrean → SATUSEHAT → payment → WA) |
| Pengerasan | Audit log lengkap, enkripsi data sensitif, uji beban, uji keamanan, backup |
| Pilot | 1–2 poli selama 2–4 minggu, kumpulkan masukan |
| Rilis | Semua poli & penunjang, publikasi app di Play Store/App Store |

## 5. Bahan presentasi yang bisa saya siapkan juga

- Slide presentasi (masalah → solusi → demo → kebutuhan → rencana).
- Video rekaman demo sebagai cadangan jika internet/perangkat bermasalah.
- Ringkasan 1 halaman untuk manajemen.
