# 03 — Aturan Bisnis

Angka di bawah adalah **usulan default** untuk prototipe. Semuanya dibuat bisa diatur dari
web admin (tabel `pengaturan`), lalu dikonfirmasi ke bagian admisi/manajemen RS.

## 1. Pendaftaran rawat jalan

| Aturan | Usulan default |
|---|---|
| Pendaftaran dibuka | H-30 s.d. hari H |
| Pendaftaran hari H ditutup | 60 menit sebelum sesi dokter berakhir |
| Batas booking per pasien | 1 booking aktif per poli per hari; maks. 3 booking aktif per pasien |
| Kuota | Per sesi dokter; dipisah **kuota JKN** dan **kuota non-JKN** |
| Kuota online vs loket | Default 70% online, 30% dicadangkan untuk loket/walk-in |
| Nomor antrean poli | Format `<KODE POLI><HURUF DOKTER>-<urut>`, mis. `PDA-012`. Urutannya per dokter per sesi. Huruf dokter membedakan dokter yang praktik bersamaan di poli yang sama; Poli Eksekutif dan Sunday Clinic mendapat huruf tersendiri |
| Estimasi jam dilayani | Jam mulai sesi + (urutan − 1) × rata-rata durasi layanan dokter (default 10 menit) |
| Pasien baru | Booking boleh online, **wajib verifikasi identitas di loket** saat check-in pertama |
| Anak < 17 tahun | Didaftarkan dari akun orang tua/wali |

## 2. Penjamin

| Penjamin | Aturan |
|---|---|
| Umum | Boleh bayar di muka (online) atau di kasir |
| BPJS – rujukan baru | Wajib rujukan FKTP aktif (berlaku 90 hari) dan poli tujuan sesuai rujukan |
| BPJS – kontrol | Wajib surat kontrol dari DPJP; tanggal booking = tanggal di surat kontrol |
| BPJS – peserta tidak aktif | Booking ditolak dengan pesan jelas, sarankan daftar sebagai umum |
| Asuransi/rekanan | Pilih perusahaan rekanan, unggah kartu asuransi; verifikasi di loket |
| Poli Eksekutif & Sunday Clinic | Khusus umum/asuransi (usulan — **konfirmasi ke RS**) |

## 3. Check-in

| Aturan | Usulan default |
|---|---|
| Jendela check-in | Mulai 60 menit sebelum estimasi jam layanan s.d. akhir sesi |
| Cara check-in | Scan QR di kiosk, check-in di loket, atau dari HP (fase lanjut: dengan validasi lokasi) |
| Tidak check-in sampai sesi berakhir | Status otomatis **tidak hadir** |
| Terlambat (nomor sudah lewat) | Disisipkan setelah 3 nomor berikutnya |

## 4. Batal & ubah jadwal

| Aturan | Usulan default |
|---|---|
| Batal oleh pasien | Paling lambat 2 jam sebelum jadwal |
| Ubah jadwal | Maks. 2 kali per booking, mengikuti ketersediaan kuota |
| Pengembalian dana (umum yang sudah bayar) | Penuh bila batal ≥ 2 jam sebelum jadwal (simulasi) |
| Dokter cuti | Semua booking terdampak dibatalkan sistem + notifikasi + tawaran pindah ke jadwal/dokter lain |
| Sanksi tidak hadir | 3 kali tidak hadir dalam 30 hari → booking online diblok 14 hari (usulan, **konfirmasi**) |

## 5. Status booking (state machine)

```mermaid
stateDiagram-v2
    [*] --> MENUNGGU_BAYAR: umum + bayar di muka
    [*] --> TERJADWAL: BPJS / asuransi / bayar di kasir
    MENUNGGU_BAYAR --> TERJADWAL: pembayaran sukses
    MENUNGGU_BAYAR --> KEDALUWARSA: 30 menit tanpa bayar
    MENUNGGU_BAYAR --> DIBATALKAN: pasien membatalkan
    TERJADWAL --> CHECK_IN: scan QR / loket
    TERJADWAL --> DIBATALKAN: pasien / sistem (dokter cuti)
    TERJADWAL --> TIDAK_HADIR: sesi berakhir
    CHECK_IN --> DIPANGGIL: petugas memanggil
    DIPANGGIL --> DILAYANI: pasien masuk
    DIPANGGIL --> CHECK_IN: tidak ada, panggil ulang nanti
    CHECK_IN --> TIDAK_HADIR: sesi berakhir sebelum dipanggil
    DIPANGGIL --> TIDAK_HADIR: 3 kali dipanggil tidak ada
    DILAYANI --> SELESAI
    SELESAI --> [*]
    DIBATALKAN --> [*]
    TIDAK_HADIR --> [*]
    KEDALUWARSA --> [*]
```

Setiap perubahan status dicatat (waktu + siapa) di `riwayat_status_booking`. Catatan waktu ini
juga yang nanti dikirim ke BPJS sebagai **task ID**:

| Task ID BPJS | Kejadian di sistem |
|---|---|
| 1 | Mulai tunggu admisi (check-in pasien baru/perlu verifikasi) |
| 2 | Mulai dilayani admisi |
| 3 | Mulai tunggu poli (check-in selesai) |
| 4 | Mulai dilayani poli (DILAYANI) |
| 5 | Selesai poli, mulai tunggu farmasi |
| 6 | Mulai dibuatkan obat |
| 7 | Obat selesai/diserahkan |
| 99 | Batal |

Task 5–7 terjadi di SIMRS/farmasi; di prototipe disimulasikan.

## 6. Penunjang

| Layanan | Aturan |
|---|---|
| Laboratorium | Tanpa slot jam, kuota harian; buka sesuai jam lab. Pemeriksaan puasa: datang pagi, instruksi puasa 8–10 jam dikirim H-1 |
| Lab atas permintaan sendiri (APS) | Hanya paket/pemeriksaan tertentu yang boleh tanpa pengantar dokter |
| Radiologi & CT Scan | Slot per modalitas (mis. CT 30 menit, USG 20 menit, Rontgen 10 menit). **Wajib surat pengantar**. CT kontras: wajib hasil ureum/kreatinin, instruksi puasa |
| Hemodialisa | Jadwal rutin per pasien (mis. Senin-Kamis shift pagi). Pasien hanya konfirmasi/ajukan tukar; perubahan disetujui petugas HD |
| MCU | Pilih paket + tanggal; kuota harian; bayar di muka (umum). Instruksi puasa dikirim H-1. MCU perusahaan didaftarkan massal oleh admin (fase lanjut) |
| Rehabilitasi medik | Satu rujukan dokter rehab → paket N sesi; pasien memilih jadwal tiap sesi |
| Hasil penunjang | Tampil di app **hanya setelah divalidasi** dokter/petugas penanggung jawab |

## 7. Identitas pasien

- Kunci pencocokan pasien lama: **NIK + tanggal lahir**, atau **No. RM + tanggal lahir**, atau **No. BPJS + tanggal lahir**.
- Jika ditemukan > 1 kecocokan → tandai "kemungkinan ganda", diselesaikan petugas rekam medis.
- Satu akun boleh mengelola banyak pasien (keluarga). Satu pasien boleh terhubung ke lebih dari satu akun
  (mis. ayah dan ibu), tetapi pemilik utama yang bisa menghapus tautan.
- Petugas tidak boleh mengubah NIK/tanggal lahir tanpa alasan yang tercatat di audit log.
