# 09 — Keputusan Terbuka & Asumsi

## A. Keputusan proyek (dijawab 24 November 2026)

| No | Pertanyaan | Jawaban |
|---|---|---|
| A1 | Nama aplikasi? | **Firdaus Care** |
| A2 | Demo lokal saja atau juga online? | **Online** (bisa dibuka dari mana saja) |
| A3 | Tech stack TypeScript disetujui? | **Disetujui** |
| A4 | Boleh memakai nama dokter & jadwal asli dari website RS? | **Boleh**. Pasien tetap fiktif |
| A5 | Tanggal presentasi? | **±1 minggu lagi**, diasumsikan Selasa, 1 Desember 2026 |
| A6 | Platform mobile? | **APK Android + web pasien**. iOS tidak dibuat |

Usulan nama (A1):

| Nama | Kesan |
|---|---|
| **Firdaus Care** (usulan utama) | Hangat, mudah diingat, nama RS tetap menonjol |
| MyFirdaus | Personal, umum dipakai app RS |
| Firdaus Sehat | Bahasa Indonesia, akrab untuk pasien lansia |
| Firdaus Go | Singkat, kesan cepat/praktis |

## B. Perlu ditanyakan ke RS (boleh dijawab "belum tahu", akan dipakai nilai default)

| No | Pertanyaan | Default bila belum ada jawaban |
|---|---|---|
| B1 | Vendor/nama SIMRS yang dipakai sekarang? | Adapter simulasi |
| B2 | Apakah bridging BPJS Antrean/Mobile JKN sudah berjalan lewat SIMRS? | Dianggap belum; sistem ini yang mengirim |
| B3 | Kuota per dokter per sesi, dan pembagian online vs loket? | 30 per sesi, 70% online |
| B4 | Poli Eksekutif & Sunday Clinic menerima BPJS? | Tidak |
| B5 | Pasien baru wajib ke loket dulu atau bisa langsung ke poli? | Wajib verifikasi di loket |
| B6 | Pemeriksaan lab apa saja yang boleh tanpa pengantar (APS)? | Darah rutin, gula darah, kolesterol, asam urat, urin rutin |
| B7 | Isi tiap paket MCU (Rp200rb–Rp1jt)? | Dibuat contoh yang masuk akal |
| B8 | Jam buka lab, radiologi, dan shift hemodialisa? | Lab 07.00–21.00, radiologi 08.00–20.00, HD 3 shift |
| B9 | Daftar perusahaan asuransi/rekanan? | 5 contoh asuransi umum |
| B10 | Sanksi untuk pasien yang sering tidak hadir? | Blok booking online 14 hari setelah 3 kali |
| B11 | Lokasi (lantai/ruang) tiap poli? | Contoh fiktif |
| B12 | Jadwal di website saling tumpang tindih (lihat catatan di bawah). Mana yang benar? | Dipakai apa adanya, dengan dua penyesuaian kecil |
| B13 | Harga layanan lab, radiologi, HD, dan rehab? | Harga contoh. Harga paket MCU sudah asli dari website |

Catatan B12 (ditemukan saat mengambil data 24 November 2026):

- Poster Poli Eksekutif memuat dokter yang juga praktik reguler di jam yang sama atau beririsan (dr. Jully Kasie, dr. Mira Fauziah, dr. Kenneth Gunawan).
- Jadwal eksekutif dr. Glenda Angeline dan jadwal Jumat dr. Kevin Trisulo **persis sama** dengan jadwal regulernya, jadi hanya dibuat sekali (reguler).
- dr. Arie Widayasa tercantum di Poli Obgyn dan Poli Obginsos pada jam yang sama.
- Jadwal yang tertulis "s.d. selesai" diberi perkiraan selesai +3 jam.

## C. Asumsi yang dipakai di dokumen ini

1. Sistem ini **pelengkap** SIMRS, bukan pengganti. Rekam medis dan billing tetap di SIMRS.
2. Satu rumah sakit, satu lokasi.
3. IGD tidak bisa di-booking (gawat darurat langsung datang).
4. Rawat inap hanya informasi ketersediaan kamar.
5. Data pasien di prototipe 100% fiktif.
