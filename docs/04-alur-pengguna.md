# 04 — Alur Pengguna

## 1. Daftar & login pertama kali

```mermaid
flowchart TD
    A[Buka app/web] --> B[Masukkan nomor HP]
    B --> C[Terima OTP<br/>prototipe: tampil di layar]
    C --> D{Akun baru?}
    D -- Ya --> E[Setujui kebijakan privasi]
    E --> F{Pernah berobat<br/>di Firdaus?}
    F -- Ya --> G[Cari: No. RM / NIK / No. BPJS<br/>+ tanggal lahir]
    G --> H{Ditemukan?}
    H -- Ya --> I[Tautkan pasien lama]
    H -- Tidak --> J[Isi data pasien baru + unggah KTP]
    F -- Tidak --> J
    D -- Tidak --> K[Beranda]
    I --> K
    J --> K
```

## 2. Daftar poli (alur utama)

```mermaid
flowchart TD
    A[Beranda: Daftar Poli] --> B[Pilih pasien<br/>diri sendiri / keluarga]
    B --> C[Pilih penjamin]
    C -- BPJS --> D[Cek kepesertaan<br/>adapter VClaim]
    D -- Tidak aktif --> D1[Tampilkan alasan<br/>tawarkan daftar Umum]
    D -- Aktif --> E[Pilih rujukan / surat kontrol]
    E --> F[Poli ditentukan dari rujukan]
    C -- Umum/Asuransi --> G[Pilih poli]
    F --> H[Pilih dokter]
    G --> H
    H --> I[Pilih tanggal & sesi<br/>lihat sisa kuota]
    I --> J[Ringkasan + keluhan singkat]
    J --> K{Umum + bayar online?}
    K -- Ya --> L[Halaman bayar<br/>simulasi]
    L --> M
    K -- Tidak --> M[Booking dibuat:<br/>kode booking + QR + nomor antrean]
    M --> N[Notifikasi WA + push]
    M --> O[Jika BPJS: kirim antrean<br/>ke adapter Antrean BPJS]
```

Pengaman kuota: saat pasien menekan "Konfirmasi", backend mengunci slot (transaksi database)
sehingga dua orang tidak bisa mendapat kuota terakhir yang sama.

## 3. Hari kunjungan

```mermaid
sequenceDiagram
    actor P as Pasien
    participant App as App pasien
    participant K as Kiosk
    participant API as Backend
    participant PL as Layar poli (perawat)
    participant TV as Display TV

    API-->>P: WA pengingat 2 jam sebelum jadwal
    P->>K: Scan QR
    K->>API: check-in(kode booking)
    API->>API: Pasien baru? → arahkan ke loket admisi
    API-->>K: Nomor antrean + lokasi poli
    API-->>App: Status: CHECK_IN, posisi antrean
    PL->>API: Panggil berikutnya
    API-->>TV: Tampilkan & suarakan "PD-012 ke Poli Penyakit Dalam"
    API-->>App: "Giliran Anda sekarang"
    PL->>API: Mulai layani → Selesai
    API-->>App: Survei kepuasan
```

## 4. Penunjang dengan surat pengantar (Radiologi/CT)

```mermaid
flowchart TD
    A[Pilih Radiologi & CT Scan] --> B[Pilih modalitas:<br/>Rontgen / USG / CT]
    B --> C{Pengantar dari<br/>dokter Firdaus?}
    C -- Ya --> D[Pilih order yang sudah ada]
    C -- Tidak --> E[Unggah foto surat pengantar]
    D --> F[Pilih tanggal & slot jam]
    E --> F
    F --> G[Tampilkan instruksi persiapan<br/>mis. puasa, bawa hasil kreatinin]
    G --> H[Booking dibuat: status TERJADWAL]
    E --> I[Petugas radiologi verifikasi pengantar]
    I -- Ditolak --> J[Notifikasi ke pasien + alasan]
```

## 5. MCU

```mermaid
flowchart LR
    A[Lihat paket MCU] --> B[Detail isi paket & harga] --> C[Pilih tanggal] --> D[Bayar] --> E[Booking + instruksi puasa]
    E --> F[H-1: pengingat puasa] --> G[Check-in] --> H[Pemeriksaan] --> I[Hasil divalidasi dokter] --> J[Hasil PDF di app]
```

## 6. Dokter cuti (dari sisi admin)

```mermaid
flowchart TD
    A[Admin input cuti dokter<br/>tanggal + sesi] --> B[Sistem cari booking terdampak]
    B --> C[Tandai DIBATALKAN alasan: dokter cuti]
    C --> D[Kirim WA + push ke tiap pasien]
    D --> E[Pasien pilih: pindah ke dokter lain/hari lain<br/>atau batal]
    C --> F[Jika BPJS: kirim pembatalan task 99 ke adapter BPJS]
```

## 7. Pemanggilan di poli (sisi perawat)

1. Perawat membuka layar **Antrean Poli** untuk dokter + sesi hari ini.
2. Daftar berisi pasien status CHECK_IN berurutan.
3. Tombol: **Panggil berikutnya**, **Panggil ulang**, **Lewati** (kembali ke antrean), **Mulai layani**, **Selesai**.
4. Setiap tombol mengubah status, mengirim event realtime ke TV dan ke app pasien, dan mencatat waktu (task ID).
