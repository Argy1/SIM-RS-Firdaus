# Perencanaan Sistem Pendaftaran Online — Firdaus Hospital

Dokumen perencanaan untuk **prototipe** sistem pendaftaran pasien terintegrasi Firdaus Hospital
(Jl. Siak Blok J5/14, Sukapura, Cilincing, Jakarta Utara — rsfirdaus.com).

> Status: **PERENCANAAN** (belum ada kode). Semua dokumen di sini adalah draf dan bisa diubah.

## Konteks singkat

- Tujuan saat ini: membuat **prototipe web + aplikasi mobile** untuk dipresentasikan ke manajemen RS.
- Integrasi asli (SIMRS, BPJS, SATUSEHAT, payment, WhatsApp) **disimulasikan** dulu.
  Setelah prototipe disetujui (ACC), simulasi diganti koneksi asli tanpa membongkar aplikasi.
- Lingkup layanan: **rawat jalan + seluruh penunjang** (lab, radiologi & CT scan, hemodialisa, MCU,
  rehabilitasi medik) ditambah informasi IGD, rawat inap, dan VK.
- Skala: 1 rumah sakit.

## Daftar dokumen

| No | Dokumen | Isi |
|---|---|---|
| 01 | [Ringkasan proyek](01-ringkasan-proyek.md) | Latar belakang, tujuan, profil RS, batas lingkup prototipe vs produksi |
| 02 | [Kebutuhan & fitur](02-kebutuhan-fitur.md) | Pengguna, daftar fitur per aplikasi, prioritas |
| 03 | [Aturan bisnis](03-aturan-bisnis.md) | Kuota, jam pendaftaran, batal, check-in, status booking, penjamin |
| 04 | [Alur pengguna](04-alur-pengguna.md) | Diagram alur pendaftaran poli, penunjang, check-in, antrean |
| 05 | [Arsitektur & tech stack](05-arsitektur-dan-stack.md) | Struktur sistem, stack, pola adapter integrasi |
| 06 | [Model data](06-model-data.md) | ERD dan penjelasan tabel |
| 07 | [Daftar layar](07-daftar-layar.md) | Semua halaman/screen per aplikasi |
| 08 | [Rencana kerja & demo](08-rencana-kerja.md) | Urutan pembangunan, skenario demo presentasi, langkah menuju produksi |
| 09 | [Keputusan terbuka](09-keputusan-terbuka.md) | Hal yang perlu dijawab/dikonfirmasi sebelum mulai coding |

## Cara membaca

Mulai dari **01**, lalu **09** (keputusan yang perlu Anda jawab). Dokumen 02–08 adalah detailnya.
Diagram ditulis dalam format Mermaid; tampil sebagai gambar di VS Code (ekstensi Markdown Preview
Mermaid Support) atau GitHub.
