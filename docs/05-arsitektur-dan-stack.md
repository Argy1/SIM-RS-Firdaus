# 05 — Arsitektur & Tech Stack

## 1. Gambaran arsitektur

```mermaid
flowchart TB
    subgraph Depan["Aplikasi depan"]
        M[App Pasien<br/>Android/iOS]
        W[Web Pasien]
        A[Web Admin/Petugas]
        K[Kiosk Check-in]
        TV[Display Antrean]
    end

    subgraph Backend["Backend (satu API)"]
        API[REST API + WebSocket]
        JOB[Job worker<br/>pengingat, notifikasi, kirim ulang]
    end

    DB[(PostgreSQL)]
    R[(Redis<br/>antrian job, realtime)]
    FS[(Penyimpanan file<br/>KTP, pengantar, hasil PDF)]

    subgraph Adapter["Lapisan integrasi (adapter)"]
        S1[SIMRS]
        S2[BPJS VClaim]
        S3[BPJS Antrean RS]
        S4[SATUSEHAT]
        S5[Payment]
        S6[WhatsApp]
    end

    M & W & A & K & TV --> API
    API --> DB
    API --> R
    JOB --> R
    JOB --> DB
    API --> FS
    API --> Adapter
    JOB --> Adapter
```

Semua aplikasi depan memakai **API yang sama**. Aturan bisnis (kuota, status, batas waktu) hanya
ditulis sekali di backend.

## 2. Pola adapter (kunci agar prototipe bisa jadi produksi)

Setiap sistem luar diakses lewat sebuah *interface*. Ada dua implementasi:
`Simulasi` (prototipe) dan `Asli` (produksi). Pilihannya diatur lewat konfigurasi (`.env`),
misalnya `BPJS_ADAPTER=simulasi`.

| Adapter | Fungsi utama | Implementasi simulasi |
|---|---|---|
| `SimrsAdapter` | cariPasien, buatPasien, buatKunjungan, ambilJadwalDokter | Data di database lokal |
| `VclaimAdapter` | cekPeserta(noKartu/NIK), ambilRujukan, ambilSuratKontrol, buatSep | Data contoh: peserta aktif, tidak aktif, rujukan kedaluwarsa |
| `AntreanBpjsAdapter` | tambahAntrean, updateWaktu(taskId), batalAntrean | Mencatat ke tabel log, tampil di halaman Status Integrasi |
| `SatusehatAdapter` | cariPasienIHS, kirimEncounter | Mengembalikan ID IHS palsu |
| `PaymentAdapter` | buatTagihan, cekStatus, webhook | Halaman bayar tiruan dengan tombol "Berhasil"/"Gagal" |
| `NotifikasiAdapter` | kirimWhatsApp, kirimPush, kirimOtp | Pesan masuk ke **Kotak Masuk WA Simulasi** yang bisa dibuka saat demo |

Selain itu, halaman **Status Integrasi** di admin menampilkan tiap adapter (Simulasi/Asli),
jumlah panggilan, dan error terakhir. Ini juga bahan presentasi bahwa sistem siap diintegrasikan.

## 3. Tech stack

| Lapisan | Pilihan | Alasan |
|---|---|---|
| Bahasa | **TypeScript** di semua bagian | Satu bahasa; tipe & validasi bisa dipakai bersama |
| Monorepo | **pnpm + Turborepo** | Semua aplikasi di satu repo, build cepat |
| Backend | **NestJS** | Terstruktur (modul, DI) cocok untuk sistem RS yang akan besar |
| ORM & migrasi | **Prisma** | Skema jelas, migrasi rapi, cepat untuk prototipe |
| Database | **PostgreSQL 16** | Andal, transaksi kuat (penting untuk kuota) |
| Antrian job & realtime | **Redis + BullMQ**, **Socket.IO** | Pengingat terjadwal, kirim ulang integrasi, antrean live |
| Validasi | **Zod** (paket bersama) | Skema yang sama dipakai di backend, web, dan app |
| Web pasien & admin | **Next.js (App Router) + Tailwind + shadcn/ui** | Cepat, responsif, komponen siap pakai |
| App mobile | **React Native (Expo) + Expo Router** | Satu kode untuk Android & iOS; demo cepat via Expo Go/APK |
| Auth | OTP (pasien), username + password (petugas), JWT access + refresh | Sederhana, aman |
| Suara display | Web Speech API (suara id-ID bawaan browser) | Tanpa biaya tambahan |
| File | Disk lokal (prototipe) → S3-compatible/MinIO (produksi) | Lewat interface penyimpanan |
| Tes | Vitest/Jest (unit), Playwright (alur web utama) | Alur kuota & status wajib dites |

Catatan lingkungan laptop: Node 24, pnpm 12, Docker 29, dan Git sudah terpasang, jadi semua bisa
dijalankan lokal dengan `docker compose`.

**Penyesuaian saat pembangunan (T0, 24 November 2026):**

- **Redis/BullMQ ditunda.** `docker compose` hanya menjalankan PostgreSQL. Pengingat terjadwal memakai penjadwal di dalam API.
- **PostgreSQL proyek di port 5433**, karena port 5432 sudah dipakai PostgreSQL lain di laptop.
- **Versi yang dipakai:** Prisma 7 dengan driver adapter `pg`, NestJS 12, TypeScript 6.
- **`packages/config` tidak dibuat.** Konfigurasi TypeScript bersama cukup ditaruh di `tsconfig.base.json` di akar repo.

## 4. Struktur folder rencana

```
SIM RS/
├─ apps/
│  ├─ api/        # NestJS: modul auth, pasien, jadwal, booking, antrean, penunjang, notifikasi, adapter
│  ├─ web/        # Next.js: web pasien
│  ├─ admin/      # Next.js: admin + /kiosk + /display
│  └─ mobile/     # Expo: app pasien
├─ packages/
│  └─ shared/     # Zod schema, tipe, enum status, konstanta, warna Firdaus
├─ tsconfig.base.json
├─ docker-compose.yml
└─ docs/          # dokumen perencanaan ini
```

## 5. Modul backend

| Modul | Tanggung jawab |
|---|---|
| `auth` | OTP, login petugas, token, peran |
| `akun` / `pasien` | Akun, profil keluarga, tautan pasien lama, pasien baru |
| `master` | Poli, dokter, ruang, layanan, paket MCU, libur, pengaturan |
| `jadwal` | Jadwal praktik, sesi per tanggal, kuota, cuti |
| `booking` | Buat/batal/ubah, state machine, nomor antrean, kode booking |
| `antrean` | Check-in, panggil, realtime, estimasi |
| `penunjang` | Order, slot, hasil, validasi |
| `pembayaran` | Tagihan, status, refund (simulasi) |
| `notifikasi` | Template, pengiriman WA/push, log |
| `integrasi` | Semua adapter + log + kirim ulang |
| `laporan` | Agregasi statistik |
| `audit` | Catatan akses & perubahan data |

## 6. Keamanan (dasar di prototipe, lengkap di produksi)

- HTTPS, CORS terbatas, rate limit pada OTP dan login.
- Hak akses per peran (RBAC); petugas poli hanya melihat pasien polinya.
- File pribadi (KTP, hasil) disajikan lewat URL sementara, tidak publik.
- Kata sandi petugas di-hash (argon2).
- Isi WhatsApp tidak memuat diagnosis/hasil; hanya pemberitahuan + tautan ke app.
- Produksi: enkripsi kolom sensitif (NIK), audit log lengkap, backup terjadwal, server di Indonesia.

## 7. Opsi menjalankan demo

| Opsi | Cara | Kelebihan | Kekurangan |
|---|---|---|---|
| A. Lokal | Laptop menjalankan semuanya; HP demo di Wi-Fi yang sama memakai Expo Go | Gratis, tidak perlu akun cloud | Hanya bisa diakses di jaringan yang sama |
| B. Online | API + DB + Redis di Railway/Render, web & admin di Vercel, APK Android via EAS Build | Bisa dibuka siapa saja dari mana saja, APK bisa dipasang manajemen | Perlu akun & mungkin biaya kecil (± US$5/bulan) |

Rekomendasi: kembangkan dengan **A**, lalu siapkan **B** menjelang presentasi.
