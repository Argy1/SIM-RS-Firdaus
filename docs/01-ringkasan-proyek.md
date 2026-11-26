# 01 — Ringkasan Proyek

## 1. Latar belakang

Saat ini pendaftaran rawat jalan Firdaus Hospital dilakukan lewat loket, telepon, atau WhatsApp
Customer Care (085126016909). Jadwal dokter hanya bisa dilihat di website dalam bentuk teks per poli.
Masalah umum yang ingin diselesaikan:

- Antrean menumpuk di loket admisi pada pagi hari.
- Pasien tidak tahu kuota/ketersediaan dokter sebelum datang.
- Pasien tidak tahu kapan gilirannya dipanggil, sehingga menunggu lama di RS.
- Pendaftaran penunjang (lab, radiologi, MCU, hemodialisa) masih manual.
- Informasi perubahan jadwal (dokter cuti/terlambat) tidak sampai ke pasien.

## 2. Tujuan

1. Pasien bisa mendaftar **dari mana saja** lewat web atau aplikasi HP.
2. Pasien tahu **nomor antrean dan estimasi waktu** sebelum berangkat.
3. Petugas punya **satu dashboard** untuk jadwal, kuota, check-in, dan pemanggilan antrean.
4. Siap diintegrasikan dengan SIMRS, BPJS (VClaim + Antrean RS/Mobile JKN), dan SATUSEHAT.

Target yang bisa diukur setelah produksi (diusulkan, dikonfirmasi saat presentasi):

| Indikator | Target |
|---|---|
| Porsi pendaftaran online | ≥ 50% kunjungan rawat jalan dalam 6 bulan |
| Waktu tunggu di loket admisi | turun ≥ 40% |
| Angka tidak hadir (no-show) | < 10% berkat pengingat |
| Kepatuhan task ID Antrean BPJS | ≥ 95% |

## 3. Profil layanan RS (dari rsfirdaus.com)

**Poliklinik (18):** Paru & Pernapasan, Penyakit Dalam, Obstetri & Ginekologi, Anak, Urologi,
Bedah, Saraf, Radiologi, Kulit (Dermatovenerologi), Jantung, Rehabilitasi Medik,
Orthopedi & Traumatologi, THT, Mata, Gigi, Kejiwaan (Psikiatri & Psikolog Klinis), Okupasi,
Subspesialis Obginsos.

**Jenis klinik khusus:** Poli Eksekutif, Sunday Clinic.

**Penunjang & fasilitas:** Laboratorium, Radiologi & CT Scan, Hemodialisa, Medical Check Up
(paket Rp200.000 – Rp1.000.000), Verlos Kamer (ruang bersalin), Rawat Inap (termasuk VIP),
IGD 24 jam (SPGDT 0881024810345).

**Penjamin:** BPJS Kesehatan, Umum, Asuransi/rekanan perusahaan.

**Identitas visual website:** biru navy `#1C3968`, aksen koral `#F37A74`, font Manrope.

## 4. Lingkup: prototipe vs produksi

| Aspek | Prototipe (sekarang) | Produksi (setelah ACC) |
|---|---|---|
| Data dokter & jadwal | Diambil dari website RS (publik) | Sinkron dari SIMRS |
| Data pasien | **Dummy/fiktif** saja | Data asli dari SIMRS |
| Login OTP | Kode OTP ditampilkan di layar (simulasi) | WhatsApp/SMS asli |
| BPJS (VClaim, Antrean) | Adapter simulasi dengan data contoh | Bridging asli (cons-id, secret, user key) |
| SATUSEHAT | Adapter simulasi | Sandbox → produksi Kemenkes |
| Pembayaran | Halaman bayar simulasi (sukses/gagal) | Payment gateway (Midtrans/Xendit) |
| Notifikasi WhatsApp | "Kotak masuk WA simulasi" di dalam demo | WhatsApp Business Platform resmi |
| Hosting | Laptop lokal dan/atau server demo online | Server RS/cloud region Jakarta |
| Keamanan & audit | Dasar (login, peran) | Lengkap (audit log, enkripsi, PDP) |

Prinsip penting: **setiap integrasi dibangun di balik "adapter"**. Prototipe memakai adapter
simulasi; produksi cukup mengganti adapter dengan yang asli. Logika aplikasi tidak berubah.

## 5. Di luar lingkup (prototipe)

- Rekam medis elektronik lengkap (itu fungsi SIMRS, bukan sistem pendaftaran).
- Billing/kasir rawat jalan lengkap (hanya pembayaran di muka untuk umum/MCU).
- Telekonsultasi (masuk rencana fase lanjut).
- Booking kamar rawat inap (hanya informasi ketersediaan; masuk rawat inap tetap lewat IGD/poli).
