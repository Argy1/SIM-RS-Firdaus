# Firdaus Care

Prototipe sistem pendaftaran online **Firdaus Hospital**: app Android, web pasien, web admin, kiosk
check-in, dan display antrean. Semua integrasi (SIMRS, BPJS, SATUSEHAT, pembayaran, WhatsApp)
masih **simulasi**. Data pasien di prototipe ini **fiktif**.

Rencana lengkap ada di folder [docs](docs/00-README.md).

## Struktur

```
apps/api          Backend NestJS + Prisma (port 4000)
apps/web          Web pasien Next.js (port 3000)
apps/admin        Meja petugas, kiosk check-in, dan display TV, Next.js (port 3001)
apps/mobile       App Android pasien, Expo + React Native Paper (Material 3)
packages/shared   Konstanta, status, skema validasi, dan fungsi bersama
packages/ui       Token & komponen "Karcis Antrean" yang dipakai web pasien dan admin
docs/             Dokumen perencanaan & usulan desain (docs/desain)
DESIGN.md         Sistem desain "Karcis Antrean" (acuan semua tampilan)
PRODUCT.md        Profil produk
```


## Menjalankan di laptop

Kebutuhan: Node 24, pnpm 12, dan Docker Desktop yang sedang berjalan.

```powershell
pnpm install
pnpm db:up                                    # PostgreSQL di Docker (port 5433)
Copy-Item apps/api/.env.example apps/api/.env # sekali saja, lalu isi JWT secret
pnpm --filter @firdaus/shared build
pnpm db:migrate                               # buat tabel
pnpm db:seed                                  # isi data demo (mengosongkan data lama!)
pnpm dev                                      # API :4000 + web pasien :3000 + admin :3001
```

- Web pasien: http://localhost:3000 (masuk dengan 081200000001, kode OTP tampil di layar karena mode demo)
- Meja petugas: http://localhost:3001 (akun demo di bawah; perawat → papan antrean, admisi → loket, petugas penunjang → papan unit, dokter penunjang → validasi hasil)
- Kiosk check-in (layar tegak): http://localhost:3001/kiosk
- Display TV ruang tunggu: http://localhost:3001/display/1 (lantai 1–3; klik "Aktifkan suara panggilan" sekali)
- Dokumentasi API (Swagger): http://localhost:4000/docs
- Cek kesehatan: http://localhost:4000/api/kesehatan
- Lihat isi database: `pnpm db:studio`

### Jam demo

`JAM_DEMO=09:30` di `apps/api/.env` membuat aturan bisnis (jendela check-in, sesi berjalan, status data demo)
memakai jam 09.30 hari ini, lalu terus berdetak. Dengan begitu antrean terlihat hidup kapan pun presentasi
dilakukan. Jalankan `pnpm db:seed` setelah mengubahnya, lalu jalankan ulang API. Kosongkan di produksi.
Log integrasi, pesan WA/push, gangguan buatan, dan riwayat tugas (T6) juga dicap dengan jam demo ini.

### Menyiapkan presentasi

Matikan `pnpm dev`, jalankan `pnpm demo:siap` (Docker, migrasi, data demo segar, daftar periksa beserta
akun perawat untuk karcis gladi), lalu nyalakan lagi `pnpm dev`. Urutan ini menjaga jam demo di API dan
data seed sama-sama mulai pukul 09.30.

### Pengingat, kirim ulang, dan tugas terjadwal (T6)

Semua tugas berjalan di dalam API (`@nestjs/schedule`); `JOB_AKTIF=false` mematikannya.

- **Pengingat** dihitung dari booking setiap menit:
  - H-1 pukul 19.00, 2 jam sebelum jadwal, persiapan puasa 18.00, batas bayar MCU 10 menit sebelum habis, dan konfirmasi hadir HD.
  - Pesan yang jatuh di jam tenang 21.00–06.00 digeser ke pagi.
  - Satu booking hanya mendapat satu pesan per jenis.
  - Pesan yang terlewat lebih dari 30 menit (misalnya server baru menyala) tidak dikirim.
  - Saat `JAM_DEMO` diisi, admin punya tombol *Kirim sekarang (demo)* untuk pesan bertanggal hari ini.
- **Kirim ulang integrasi:** panggilan BPJS Antrean dan SATUSEHAT yang gagal disimpan di tabel `kirim_ulang`, lalu dicoba lagi 30 detik, 1 menit, kemudian tiap 2 menit. Lewat 1 jam masih gagal, statusnya menjadi "perlu tindakan". Task ID dikirim dengan waktu kejadian aslinya.
- **Simulasi gangguan** (admin → Integrasi, peran IT): adapter yang dipilih menjawab HTTP 503 selama 2, 5, atau 10 menit.

### App Android (T5)

Kebutuhan tambahan: Android SDK (dari Android Studio) dan JDK 21. App ini memakai modul native
(notifikasi antrean di layar kunci), jadi **tidak bisa dibuka lewat Expo Go**; pasang APK-nya.

```powershell
cd apps/mobile
npx expo prebuild --platform android          # membuat folder android/ (sekali, atau setelah app.json berubah)
cd android
./gradlew assembleRelease -PreactNativeArchitectures=arm64-v8a
# APK: apps/mobile/android/app/build/outputs/apk/release/app-release.apk
```

- **HP asli:** HP dan laptop di Wi-Fi yang sama. Di layar Masuk, ketuk *Server demo · ubah* lalu isi
  `http://<IP laptop>:4000/api` (cek IP dengan `ipconfig`). Bila Windows Firewall bertanya, izinkan Node.js.
- **Emulator:** alamat bawaan `http://10.0.2.2:4000/api` sudah mengarah ke laptop.
- **Pengembangan:** `pnpm --filter @firdaus/mobile start` (Metro), lalu build debug
  `./gradlew assembleDebug -PreactNativeArchitectures=x86_64` dan pasang ke emulator.
- **Push saat app tertutup** butuh akun Firebase (FCM). Tanpa itu, notifikasi tetap muncul selama app
  berjalan atau sedang menunggu antrean (layanan latar), lewat kanal realtime `akun:<id>`.
- Di Windows, jalur `node_modules/.pnpm` terlalu panjang untuk ninja (batas 260 karakter); plugin
  `apps/mobile/plugins/jalur-cxx-pendek.js` memindahkan build C++ ke `apps/mobile/.cxx`.

## Tes

```powershell
pnpm --filter @firdaus/api test:unit   # aturan murni: status, kuota, format, waktu WIB
pnpm --filter @firdaus/api test:e2e    # alur lengkap lewat HTTP, termasuk T6 (MENGISI ULANG data demo tanpa riwayat;
                                       # jalankan `pnpm db:seed` sesudahnya untuk data presentasi)
```

## API yang sudah tersedia (T1–T6)

| Area | Endpoint utama |
|---|---|
| Login pasien | `POST /api/auth/otp/minta`, `POST /api/auth/otp/verifikasi` (mode demo: kode OTP ikut di respons) |
| Login petugas | `POST /api/auth/petugas/masuk`, `GET /api/auth/petugas/saya` |
| Token | `POST /api/auth/refresh`, `POST /api/auth/keluar` |
| Akun & keluarga | `GET/PATCH /api/akun/saya`, `GET /api/akun/pasien`, `POST /api/akun/pasien/hubungkan`, `POST /api/akun/pasien/baru`, `GET /api/akun/pasien/:id/bpjs` |
| Master | `GET /api/poli`, `/api/poli/:kode/dokter`, `/api/dokter/:id`, `/api/penjamin`, `/api/penunjang`, `/api/mcu`, `/api/kamar` |
| Jadwal | `GET /api/jadwal/ketersediaan?poli=PD&penjamin=BPJS` |
| Booking poli | `POST /api/booking/poli`, `GET /api/booking`, `GET /api/booking/:kode`, `POST /api/booking/:kode/batal`, `POST /api/booking/:kode/ubah-jadwal`, `POST /api/booking/:kode/survei` (T5, nilai 1–5 setelah selesai) |
| Notifikasi | push ke app Android lewat realtime ruang `akun:<id>` peristiwa `notifikasi` (T5); `GET /api/notifikasi`, `POST /api/notifikasi/:id/baca`, `GET /api/simulasi/wa` (Kotak Masuk WA Simulasi, petugas) |
| Integrasi | `GET /api/integrasi/status`, `GET /api/integrasi/log?adapter=`, `POST /api/integrasi/:adapter/uji`, `GET /api/integrasi/tugas`, `GET /api/integrasi/kirim-ulang` (IT & manajemen); `POST /api/integrasi/gangguan`, `DELETE /api/integrasi/gangguan/:adapter`, `POST /api/integrasi/kirim-ulang/:id` (IT) |
| Pengingat (T6) | `GET /api/pengingat?tab=akan\|terkirim\|gagal`, `POST /api/pengingat/kirim-sekarang` (hanya mode demo), `GET /api/pengingat/template`, `PUT /api/pengingat/template/:id` (manajemen & IT) |
| Laporan (T6) | `GET /api/laporan?periode=hari\|7\|30`, `GET /api/laporan/csv?periode=` (manajemen & IT) |
| Antrean poli (petugas) | `GET /api/admin/antrean/:poli`, `POST /api/admin/antrean/sesi/:id/panggil-berikutnya`, `POST /api/admin/antrean/booking/:kode/{panggil-ulang,lewati,layani,selesai,tidak-hadir,check-in}` |
| Admin | `GET /api/admin/ringkasan`, `/api/admin/loket`, `/api/admin/cari?q=`, `POST /api/admin/pasien/:id/verifikasi`, `GET /api/admin/jadwal/:poli`, `POST /api/admin/cuti/pratinjau`, `POST /api/admin/cuti` |
| Kiosk & display (publik) | `POST /api/kiosk/cari`, `POST /api/kiosk/check-in`, `GET /api/display/lantai/:lantai` |
| Penunjang (pasien) | `GET /api/penunjang/katalog`, `GET /api/penunjang/:unit/slot`, `POST /api/booking/penunjang`, `POST /api/booking/:kode/bayar`, `POST /api/booking/:kode/bayar/simulasi-lunas`, `GET /api/penunjang/order`, `POST /api/penunjang/pengantar` (multipart), `GET /api/penunjang/syarat-ginjal/:pasienId` |
| HD & rehab | `GET /api/hd/saya`, `POST /api/booking/:kode/konfirmasi-hadir`, `POST /api/booking/:kode/tukar`, `GET /api/terapi/saya`, `POST /api/terapi/:id/sesi` |
| Hasil | `GET /api/hasil`, `GET /api/hasil/:id` (hanya setelah divalidasi), `GET /api/hasil/:id/tautan` → `GET /api/berkas/hasil/:id?t=` (PDF, tautan 10 menit) |
| Unit penunjang (petugas) | `GET /api/admin/penunjang/papan/:jenis`, `POST /api/admin/penunjang/booking/:kode/{hadir,mulai,selesai,tidak-hadir}`, `POST /api/admin/penunjang/booking/:kode/hasil` (PDF + nilai/kesan), `POST /api/admin/penunjang/tukar/:id/{setujui,tolak}` |
| Validasi dokter | `GET /api/admin/penunjang/validasi`, `POST /api/admin/penunjang/hasil/:id/validasi`, `POST /api/admin/penunjang/hasil/:id/kembalikan` |
| Realtime | Socket.IO namespace `/realtime`, kirim `gabung` dengan ruang `poli:PD`, `unit:LAB`, `display:lantai-1`, `booking:FC-XXXXXX`, atau `admin`; peristiwa `antrean` dan `penunjang` |

## Data demo

| Isi | Sumber |
|---|---|
| 18 poli, 49 dokter, 197 jadwal mingguan (termasuk Poli Eksekutif & Sunday Clinic) | rsfirdaus.com, 24 November 2026 |
| 6 paket MCU beserta isi & harga | rsfirdaus.com |
| 24 rekanan asuransi | Poster rekanan di rsfirdaus.com |
| Layanan lab, radiologi, HD, rehab | Contoh (harga belum dari RS) |
| Pasien, peserta BPJS, rujukan | **Fiktif**, lihat `apps/api/prisma/seed/data/pasien.ts` |
| Riwayat kunjungan 30 hari untuk Laporan (± 7.900 kunjungan, ulasan, log BPJS) | **Fiktif**, `apps/api/prisma/seed/riwayat-demo.ts`, ditandai DATA DEMO |

Akun demo:

- **Pasien:** login dengan nomor HP `081200000001` (Budi Santoso + istri + anak). OTP masih disimulasikan.
- **Petugas:** username `admin`, `admisi`, `perawat.pd`, `perawat.anak`, `perawat.og`, `lab`, `radiologi`, `hd`, `mcu`, `manajemen`, atau `it`. Kata sandinya `firdaus123`.
- **Dokter penunjang (validasi hasil):** `dr.lab`, `dr.rad`, `dr.mcu` (nama fiktif sampai data RS tersedia).
- **Skenario T4:** hasil lab Budi (LAB-0412) sudah diunggah dan menunggu `dr.lab`; buka karcisnya di web pasien, lalu tekan *Validasi & terbitkan* di admin: cap ke-4 dan ke-5 langsung muncul. Order Rontgen Thorax dari dr. Rizki Savina menunggu dijadwalkan; Hendra (`081200000004`) punya jadwal HD rutin; Rina (`081200000005`) punya kartu 8 sesi terapi.
- **Karcis gladi Hari H:** seed membuat karcis `FC-RAHMA7` (Siti, akun Budi) di sesi reguler yang sedang berjalan pada jam demo, sudah bisa check-in, dengan 4 pasien check-in di depannya. Ketik kodenya di kiosk, lalu tekan *Panggil berikutnya* lewat akun perawat yang dicetak di akhir `pnpm db:seed`. Pesan "3 nomor lagi" masuk setelah panggilan pertama, *Giliran Anda* di panggilan kelima.
- **Skenario T5 (app Android):** masuk sebagai Budi, *Daftar berobat* → Poli spesialis → Penyakit Dalam → BPJS → pilih sesi → karcis tercetak. Check-in di kiosk, lalu tekan *Panggil berikutnya* di papan perawat: notifikasi di layar kunci menghitung mundur ("3 nomor lagi"), lalu *Giliran Anda* muncul sebagai heads-up dengan bunyi dan getar.
- **Skenario T6 (manajemen & IT):**
  - Masuk sebagai `manajemen` dan buka *Laporan*: empat target proyek, periode hari ini, 7, dan 30 hari, *Unduh CSV*, dan *Cetak PDF*.
  - Masuk sebagai `admisi` dan buka *Pengingat*, lalu tekan *Kirim sekarang (demo)*. Pesannya muncul di *WA demo* (beserta jejak push) dan di aplikasi pasien.
  - Masuk sebagai `it`, buka *Integrasi*, lalu pilih *Mulai gangguan* untuk Antrean BPJS. Tekan *Layani* untuk pasien BPJS di papan perawat. Panggilannya gagal dan masuk antrean kirim ulang.
  - Tekan *Hentikan gangguan*: dalam ±30 detik status berubah menjadi *Pulih*. Lihat juga tab *Tugas terjadwal*.
