# 06 — Model Data (ERD awal)

Ini rancangan awal; nama kolom final akan mengikuti skema Prisma. Kolom audit standar
(`dibuat_pada`, `diubah_pada`) ada di semua tabel dan tidak ditulis ulang.

## 1. Diagram

```mermaid
erDiagram
    AKUN ||--o{ AKUN_PASIEN : mengelola
    PASIEN ||--o{ AKUN_PASIEN : dikelola
    AKUN ||--o{ PERSETUJUAN : menyetujui
    PASIEN ||--o{ DOKUMEN : memiliki
    PASIEN ||--o{ BOOKING : membuat

    POLI ||--o{ JADWAL_PRAKTIK : punya
    DOKTER ||--o{ JADWAL_PRAKTIK : praktik
    JADWAL_PRAKTIK ||--o{ SESI_PRAKTIK : "dibuat per tanggal"
    DOKTER ||--o{ CUTI_DOKTER : mengajukan
    SESI_PRAKTIK ||--o{ BOOKING : menampung

    UNIT_PENUNJANG ||--o{ LAYANAN_PENUNJANG : menyediakan
    UNIT_PENUNJANG ||--o{ SLOT_PENUNJANG : membuka
    SLOT_PENUNJANG ||--o{ BOOKING : menampung
    LAYANAN_PENUNJANG ||--o{ BOOKING_ITEM : dipesan
    PAKET_MCU ||--o{ BOOKING : dipilih
    BOOKING ||--o{ BOOKING_ITEM : berisi

    PENJAMIN ||--o{ BOOKING : menjamin
    BOOKING ||--o{ RIWAYAT_STATUS : tercatat
    BOOKING ||--o| PEMBAYARAN : dibayar
    BOOKING ||--o{ HASIL_PENUNJANG : menghasilkan
    BOOKING ||--o{ ORDER_PENUNJANG : "dokter memesan"
    PASIEN ||--o{ JADWAL_HD : "jadwal rutin"

    AKUN ||--o{ NOTIFIKASI : menerima
    PETUGAS ||--o{ AUDIT_LOG : melakukan

    AKUN {
        uuid id PK
        string no_hp UK
        string nama
    }
    PASIEN {
        uuid id PK
        string no_rm UK "dari SIMRS, null jika belum verifikasi"
        string nik
        string no_bpjs
        string nama
        date tgl_lahir
        enum jenis_kelamin
        string alamat
        enum status_verifikasi "BARU, TERVERIFIKASI, GANDA"
        string ihs_id "SATUSEHAT"
    }
    AKUN_PASIEN {
        uuid akun_id FK
        uuid pasien_id FK
        enum hubungan "DIRI_SENDIRI, ANAK, ORANG_TUA, PASANGAN, LAINNYA"
    }
    POLI {
        uuid id PK
        string kode UK "PD, ANAK, OBG, ..."
        string nama
        string lokasi "lantai/ruang"
        string kode_bpjs
    }
    DOKTER {
        uuid id PK
        string nama
        string spesialisasi
        string kode_bpjs
        string foto
    }
    JADWAL_PRAKTIK {
        uuid id PK
        uuid dokter_id FK
        uuid poli_id FK
        int hari "1=Senin..7=Minggu"
        time jam_mulai
        time jam_selesai
        int kuota_jkn
        int kuota_non_jkn
        enum jenis_klinik "REGULER, EKSEKUTIF, SUNDAY"
        int durasi_rata_menit
    }
    SESI_PRAKTIK {
        uuid id PK
        uuid jadwal_id FK
        date tanggal
        int terpakai_jkn
        int terpakai_non_jkn
        enum status "BUKA, PENUH, CUTI, LIBUR, SELESAI"
        uuid dokter_pengganti_id
        int nomor_dipanggil
    }
    BOOKING {
        uuid id PK
        string kode_booking UK
        uuid pasien_id FK
        uuid akun_id FK
        enum jenis "POLI, LAB, RADIOLOGI, HD, MCU, REHAB"
        uuid sesi_praktik_id FK "untuk poli"
        uuid slot_penunjang_id FK "untuk penunjang"
        uuid penjamin_id FK
        string no_rujukan
        string no_surat_kontrol
        string no_sep
        string nomor_antrean "PD-012"
        int urutan
        timestamp estimasi_dilayani
        enum status
        enum sumber "APP, WEB, LOKET, KIOSK, MOBILE_JKN"
        int jumlah_ubah
    }
    RIWAYAT_STATUS {
        uuid booking_id FK
        enum dari
        enum ke
        int task_id_bpjs
        uuid oleh
        timestamp waktu
    }
    LAYANAN_PENUNJANG {
        uuid id PK
        string nama
        bool butuh_pengantar
        bool butuh_puasa
        text persiapan
        int durasi_menit
        decimal harga
    }
    HASIL_PENUNJANG {
        uuid id PK
        uuid booking_id FK
        string file
        uuid divalidasi_oleh
        timestamp terbit_pada
    }
```

## 2. Tabel pendukung (tidak digambar)

| Tabel | Isi |
|---|---|
| `persetujuan` | akun, versi kebijakan privasi, waktu, IP |
| `dokumen` | pasien, jenis (KTP, KARTU_ASURANSI, PENGANTAR, RUJUKAN), lokasi file, status verifikasi |
| `cuti_dokter` | dokter, tanggal mulai–selesai, sesi, alasan, dokter pengganti |
| `hari_libur` | tanggal, keterangan (layanan tutup kecuali IGD) |
| `unit_penunjang` | LAB, RADIOLOGI (per modalitas: RONTGEN/USG/CT), HD, MCU, REHAB; jam buka; kuota harian |
| `slot_penunjang` | unit, tanggal, jam, kapasitas, terpakai |
| `paket_mcu` + `paket_mcu_item` | nama paket, harga, isi pemeriksaan |
| `booking_item` | layanan penunjang yang dipesan dalam satu booking |
| `order_penunjang` | order dari dokter poli → layanan, status (BELUM_DIJADWALKAN/DIJADWALKAN) |
| `jadwal_hd` | pasien, hari (mis. Senin & Kamis), shift (pagi/siang/sore), mesin |
| `paket_terapi` | pasien, jumlah sesi, sesi terpakai (rehab medik) |
| `penjamin` | UMUM, BPJS, daftar asuransi/perusahaan rekanan |
| `pembayaran` | booking, jumlah, metode, status, referensi gateway, refund |
| `notifikasi` | akun, kanal (WA/PUSH), template, isi, status kirim |
| `template_notifikasi` | kode kejadian, isi dengan variabel `{nama}`, `{kode_booking}` |
| `petugas` | username, nama, hash kata sandi, peran, unit |
| `audit_log` | petugas/akun, aksi, entitas, id entitas, data sebelum/sesudah, waktu |
| `log_integrasi` | adapter, operasi, request, response, status, durasi, percobaan ke- |
| `pengaturan` | kunci–nilai aturan bisnis (lihat dokumen 03) |
| `survei` | booking, nilai 1–5, komentar |

## 3. Poin desain penting

- **Kuota aman dari rebutan**: saat booking, baris `sesi_praktik` dikunci (`SELECT … FOR UPDATE`)
  di dalam transaksi, lalu `terpakai_*` dinaikkan. Jika sudah penuh → ditolak.
- **Sesi per tanggal** dibuat otomatis dari `jadwal_praktik` untuk 30 hari ke depan (job harian).
  Cuti/libur cukup mengubah status sesi, tidak menghapus jadwal.
- **Nomor antrean** diambil dari `urutan` per sesi; dibuat di dalam transaksi yang sama dengan kuota.
- **Riwayat status** tidak pernah dihapus, karena menjadi dasar laporan waktu tunggu dan task ID BPJS.
- **Data pasien dari SIMRS adalah acuan** di produksi; tabel `pasien` di sistem ini berperan sebagai salinan/cache
  dengan `no_rm` sebagai kunci penghubung.
