-- CreateEnum
CREATE TYPE "JenisKelamin" AS ENUM ('L', 'P');

-- CreateEnum
CREATE TYPE "StatusVerifikasiPasien" AS ENUM ('BARU', 'TERVERIFIKASI', 'GANDA');

-- CreateEnum
CREATE TYPE "Hubungan" AS ENUM ('DIRI_SENDIRI', 'ANAK', 'ORANG_TUA', 'PASANGAN', 'LAINNYA');

-- CreateEnum
CREATE TYPE "JenisKlinik" AS ENUM ('REGULER', 'EKSEKUTIF', 'SUNDAY');

-- CreateEnum
CREATE TYPE "StatusSesi" AS ENUM ('BUKA', 'PENUH', 'CUTI', 'LIBUR', 'SELESAI');

-- CreateEnum
CREATE TYPE "JenisBooking" AS ENUM ('POLI', 'LAB', 'RADIOLOGI', 'HD', 'MCU', 'REHAB');

-- CreateEnum
CREATE TYPE "StatusBooking" AS ENUM ('MENUNGGU_BAYAR', 'TERJADWAL', 'CHECK_IN', 'DIPANGGIL', 'DILAYANI', 'SELESAI', 'DIBATALKAN', 'TIDAK_HADIR', 'KEDALUWARSA');

-- CreateEnum
CREATE TYPE "SumberBooking" AS ENUM ('APP', 'WEB', 'LOKET', 'KIOSK', 'MOBILE_JKN');

-- CreateEnum
CREATE TYPE "JenisPenjamin" AS ENUM ('UMUM', 'BPJS', 'ASURANSI', 'PERUSAHAAN');

-- CreateEnum
CREATE TYPE "JenisUnitPenunjang" AS ENUM ('LAB', 'RADIOLOGI', 'HD', 'MCU', 'REHAB');

-- CreateEnum
CREATE TYPE "StatusSlot" AS ENUM ('BUKA', 'PENUH', 'TUTUP');

-- CreateEnum
CREATE TYPE "JenisDokumen" AS ENUM ('KTP', 'KARTU_BPJS', 'KARTU_ASURANSI', 'PENGANTAR', 'RUJUKAN', 'LAINNYA');

-- CreateEnum
CREATE TYPE "StatusDokumen" AS ENUM ('MENUNGGU', 'DISETUJUI', 'DITOLAK');

-- CreateEnum
CREATE TYPE "StatusOrderPenunjang" AS ENUM ('BELUM_DIJADWALKAN', 'DIJADWALKAN', 'SELESAI', 'BATAL');

-- CreateEnum
CREATE TYPE "StatusHasil" AS ENUM ('DRAF', 'TERVALIDASI');

-- CreateEnum
CREATE TYPE "ShiftHd" AS ENUM ('PAGI', 'SIANG', 'SORE');

-- CreateEnum
CREATE TYPE "StatusPembayaran" AS ENUM ('MENUNGGU', 'BERHASIL', 'GAGAL', 'KEDALUWARSA', 'REFUND');

-- CreateEnum
CREATE TYPE "MetodeBayar" AS ENUM ('QRIS', 'VA_BCA', 'VA_MANDIRI', 'VA_BNI', 'VA_BRI', 'KARTU_KREDIT', 'TUNAI');

-- CreateEnum
CREATE TYPE "KanalNotifikasi" AS ENUM ('WA', 'PUSH');

-- CreateEnum
CREATE TYPE "StatusNotifikasi" AS ENUM ('ANTRE', 'TERKIRIM', 'GAGAL', 'DIBACA');

-- CreateEnum
CREATE TYPE "PeranPetugas" AS ENUM ('SUPERADMIN', 'ADMISI', 'PERAWAT_POLI', 'PETUGAS_PENUNJANG', 'MANAJEMEN', 'IT');

-- CreateEnum
CREATE TYPE "StatusAntreanLoket" AS ENUM ('MENUNGGU', 'DIPANGGIL', 'DILAYANI', 'SELESAI', 'DILEWATI');

-- CreateEnum
CREATE TYPE "ModeIntegrasi" AS ENUM ('SIMULASI', 'ASLI');

-- CreateEnum
CREATE TYPE "StatusLogIntegrasi" AS ENUM ('BERHASIL', 'GAGAL');

-- CreateEnum
CREATE TYPE "StatusPesertaBpjs" AS ENUM ('AKTIF', 'TIDAK_AKTIF');

-- CreateEnum
CREATE TYPE "JenisRujukan" AS ENUM ('RUJUKAN_FKTP', 'RUJUKAN_RS', 'SURAT_KONTROL');

-- CreateTable
CREATE TABLE "akun" (
    "id" UUID NOT NULL,
    "no_hp" TEXT NOT NULL,
    "nama" TEXT,
    "email" TEXT,
    "push_token" TEXT,
    "bahasa" TEXT NOT NULL DEFAULT 'id',
    "diblokir_sampai" TIMESTAMP(3),
    "terakhir_masuk" TIMESTAMP(3),
    "dibuat_pada" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "diubah_pada" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "akun_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "otp" (
    "id" UUID NOT NULL,
    "no_hp" TEXT NOT NULL,
    "kode_hash" TEXT NOT NULL,
    "kedaluwarsa" TIMESTAMP(3) NOT NULL,
    "percobaan" INTEGER NOT NULL DEFAULT 0,
    "dipakai" BOOLEAN NOT NULL DEFAULT false,
    "dibuat_pada" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "otp_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sesi_login" (
    "id" UUID NOT NULL,
    "akun_id" UUID,
    "petugas_id" UUID,
    "token_hash" TEXT NOT NULL,
    "perangkat" TEXT,
    "kedaluwarsa" TIMESTAMP(3) NOT NULL,
    "dicabut_pada" TIMESTAMP(3),
    "dibuat_pada" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "sesi_login_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "persetujuan" (
    "id" UUID NOT NULL,
    "akun_id" UUID NOT NULL,
    "versi" TEXT NOT NULL,
    "ip" TEXT,
    "dibuat_pada" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "persetujuan_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "pasien" (
    "id" UUID NOT NULL,
    "no_rm" TEXT,
    "nik" TEXT,
    "no_bpjs" TEXT,
    "nama" TEXT NOT NULL,
    "tempat_lahir" TEXT,
    "tgl_lahir" DATE NOT NULL,
    "jenis_kelamin" "JenisKelamin" NOT NULL,
    "alamat" TEXT,
    "no_hp" TEXT,
    "email" TEXT,
    "golongan_darah" TEXT,
    "status_verifikasi" "StatusVerifikasiPasien" NOT NULL DEFAULT 'BARU',
    "ihs_id" TEXT,
    "catatan" TEXT,
    "dibuat_pada" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "diubah_pada" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "pasien_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "akun_pasien" (
    "akun_id" UUID NOT NULL,
    "pasien_id" UUID NOT NULL,
    "hubungan" "Hubungan" NOT NULL,
    "dibuat_pada" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "akun_pasien_pkey" PRIMARY KEY ("akun_id","pasien_id")
);

-- CreateTable
CREATE TABLE "dokumen" (
    "id" UUID NOT NULL,
    "pasien_id" UUID NOT NULL,
    "booking_id" UUID,
    "jenis" "JenisDokumen" NOT NULL,
    "nama_file" TEXT NOT NULL,
    "lokasi" TEXT NOT NULL,
    "mime" TEXT NOT NULL,
    "ukuran" INTEGER NOT NULL,
    "status" "StatusDokumen" NOT NULL DEFAULT 'MENUNGGU',
    "catatan" TEXT,
    "diverifikasi_oleh" UUID,
    "dibuat_pada" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "dokumen_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "poli" (
    "id" UUID NOT NULL,
    "kode" TEXT NOT NULL,
    "nama" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "deskripsi" TEXT,
    "layanan" TEXT[],
    "lokasi" TEXT,
    "kode_bpjs" TEXT,
    "terima_bpjs" BOOLEAN NOT NULL DEFAULT true,
    "urutan" INTEGER NOT NULL DEFAULT 0,
    "aktif" BOOLEAN NOT NULL DEFAULT true,
    "dibuat_pada" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "diubah_pada" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "poli_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "dokter" (
    "id" UUID NOT NULL,
    "nama" TEXT NOT NULL,
    "spesialisasi" TEXT NOT NULL,
    "kode_bpjs" TEXT,
    "foto" TEXT,
    "profil" TEXT,
    "dengan_perjanjian" BOOLEAN NOT NULL DEFAULT false,
    "aktif" BOOLEAN NOT NULL DEFAULT true,
    "dibuat_pada" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "diubah_pada" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "dokter_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "jadwal_praktik" (
    "id" UUID NOT NULL,
    "dokter_id" UUID NOT NULL,
    "poli_id" UUID NOT NULL,
    "hari" INTEGER NOT NULL,
    "jam_mulai" TEXT NOT NULL,
    "jam_selesai" TEXT NOT NULL,
    "selesai_tentatif" BOOLEAN NOT NULL DEFAULT false,
    "jenis_klinik" "JenisKlinik" NOT NULL DEFAULT 'REGULER',
    "kuota_jkn" INTEGER NOT NULL,
    "kuota_non_jkn" INTEGER NOT NULL,
    "persen_online" INTEGER NOT NULL DEFAULT 70,
    "durasi_rata_menit" INTEGER NOT NULL DEFAULT 10,
    "catatan" TEXT,
    "aktif" BOOLEAN NOT NULL DEFAULT true,
    "dibuat_pada" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "diubah_pada" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "jadwal_praktik_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sesi_praktik" (
    "id" UUID NOT NULL,
    "jadwal_id" UUID NOT NULL,
    "tanggal" DATE NOT NULL,
    "jam_mulai" TEXT NOT NULL,
    "jam_selesai" TEXT NOT NULL,
    "status" "StatusSesi" NOT NULL DEFAULT 'BUKA',
    "kuota_jkn" INTEGER NOT NULL,
    "kuota_non_jkn" INTEGER NOT NULL,
    "terpakai_jkn" INTEGER NOT NULL DEFAULT 0,
    "terpakai_non_jkn" INTEGER NOT NULL DEFAULT 0,
    "urutan_terakhir" INTEGER NOT NULL DEFAULT 0,
    "nomor_dipanggil" INTEGER,
    "dokter_pengganti_id" UUID,
    "catatan" TEXT,
    "dibuat_pada" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "diubah_pada" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "sesi_praktik_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "cuti_dokter" (
    "id" UUID NOT NULL,
    "dokter_id" UUID NOT NULL,
    "jadwal_id" UUID,
    "tanggal_mulai" DATE NOT NULL,
    "tanggal_selesai" DATE NOT NULL,
    "alasan" TEXT NOT NULL,
    "dokter_pengganti_id" UUID,
    "dibuat_oleh" UUID,
    "dibuat_pada" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "cuti_dokter_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "hari_libur" (
    "id" UUID NOT NULL,
    "tanggal" DATE NOT NULL,
    "keterangan" TEXT NOT NULL,

    CONSTRAINT "hari_libur_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "unit_penunjang" (
    "id" UUID NOT NULL,
    "kode" TEXT NOT NULL,
    "nama" TEXT NOT NULL,
    "jenis" "JenisUnitPenunjang" NOT NULL,
    "modalitas" TEXT,
    "lokasi" TEXT,
    "hari_buka" INTEGER[],
    "jam_buka" TEXT NOT NULL,
    "jam_tutup" TEXT NOT NULL,
    "durasi_slot_menit" INTEGER NOT NULL DEFAULT 30,
    "kapasitas_per_slot" INTEGER NOT NULL DEFAULT 4,
    "tanpa_slot_jam" BOOLEAN NOT NULL DEFAULT false,
    "aktif" BOOLEAN NOT NULL DEFAULT true,
    "urutan" INTEGER NOT NULL DEFAULT 0,
    "dibuat_pada" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "diubah_pada" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "unit_penunjang_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "layanan_penunjang" (
    "id" UUID NOT NULL,
    "unit_id" UUID NOT NULL,
    "kode" TEXT NOT NULL,
    "nama" TEXT NOT NULL,
    "kategori" TEXT,
    "butuh_pengantar" BOOLEAN NOT NULL DEFAULT false,
    "butuh_puasa" BOOLEAN NOT NULL DEFAULT false,
    "lama_puasa_jam" INTEGER,
    "persiapan" TEXT,
    "durasi_menit" INTEGER NOT NULL DEFAULT 15,
    "harga" INTEGER NOT NULL,
    "estimasi_hasil" TEXT,
    "aktif" BOOLEAN NOT NULL DEFAULT true,
    "dibuat_pada" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "diubah_pada" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "layanan_penunjang_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "slot_penunjang" (
    "id" UUID NOT NULL,
    "unit_id" UUID NOT NULL,
    "tanggal" DATE NOT NULL,
    "jam_mulai" TEXT NOT NULL,
    "jam_selesai" TEXT NOT NULL,
    "kapasitas" INTEGER NOT NULL,
    "terpakai" INTEGER NOT NULL DEFAULT 0,
    "status" "StatusSlot" NOT NULL DEFAULT 'BUKA',

    CONSTRAINT "slot_penunjang_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "paket_mcu" (
    "id" UUID NOT NULL,
    "kode" TEXT NOT NULL,
    "nama" TEXT NOT NULL,
    "deskripsi" TEXT,
    "harga" INTEGER NOT NULL,
    "untuk_jenis_kelamin" "JenisKelamin",
    "persiapan" TEXT,
    "urutan" INTEGER NOT NULL DEFAULT 0,
    "aktif" BOOLEAN NOT NULL DEFAULT true,
    "dibuat_pada" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "diubah_pada" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "paket_mcu_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "paket_mcu_item" (
    "id" UUID NOT NULL,
    "paket_id" UUID NOT NULL,
    "layanan_id" UUID,
    "nama" TEXT NOT NULL,
    "urutan" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "paket_mcu_item_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "penjamin" (
    "id" UUID NOT NULL,
    "kode" TEXT NOT NULL,
    "nama" TEXT NOT NULL,
    "jenis" "JenisPenjamin" NOT NULL,
    "aktif" BOOLEAN NOT NULL DEFAULT true,
    "urutan" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "penjamin_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "booking" (
    "id" UUID NOT NULL,
    "kode_booking" TEXT NOT NULL,
    "pasien_id" UUID NOT NULL,
    "akun_id" UUID,
    "jenis" "JenisBooking" NOT NULL,
    "sesi_praktik_id" UUID,
    "slot_penunjang_id" UUID,
    "tanggal" DATE NOT NULL,
    "paket_mcu_id" UUID,
    "penjamin_id" UUID NOT NULL,
    "no_polis" TEXT,
    "no_rujukan" TEXT,
    "no_surat_kontrol" TEXT,
    "no_sep" TEXT,
    "kuota_jkn" BOOLEAN NOT NULL DEFAULT false,
    "nomor_antrean" TEXT,
    "urutan" INTEGER,
    "estimasi_dilayani" TIMESTAMP(3),
    "status" "StatusBooking" NOT NULL,
    "sumber" "SumberBooking" NOT NULL,
    "keluhan" TEXT,
    "total_biaya" INTEGER,
    "jumlah_ubah" INTEGER NOT NULL DEFAULT 0,
    "jumlah_panggil" INTEGER NOT NULL DEFAULT 0,
    "alasan_batal" TEXT,
    "check_in_pada" TIMESTAMP(3),
    "dipanggil_pada" TIMESTAMP(3),
    "mulai_layan_pada" TIMESTAMP(3),
    "selesai_pada" TIMESTAMP(3),
    "dibatalkan_pada" TIMESTAMP(3),
    "dipindah_dari_id" UUID,
    "dibuat_pada" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "diubah_pada" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "booking_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "booking_item" (
    "id" UUID NOT NULL,
    "booking_id" UUID NOT NULL,
    "layanan_id" UUID NOT NULL,
    "harga" INTEGER NOT NULL,

    CONSTRAINT "booking_item_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "riwayat_status" (
    "id" UUID NOT NULL,
    "booking_id" UUID NOT NULL,
    "dari" "StatusBooking",
    "ke" "StatusBooking" NOT NULL,
    "task_id_bpjs" INTEGER,
    "oleh_petugas_id" UUID,
    "oleh_akun_id" UUID,
    "catatan" TEXT,
    "waktu" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "riwayat_status_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "order_penunjang" (
    "id" UUID NOT NULL,
    "pasien_id" UUID NOT NULL,
    "booking_asal_id" UUID,
    "booking_tujuan_id" UUID,
    "layanan_id" UUID NOT NULL,
    "dokter_id" UUID NOT NULL,
    "catatan_klinis" TEXT,
    "status" "StatusOrderPenunjang" NOT NULL DEFAULT 'BELUM_DIJADWALKAN',
    "dibuat_pada" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "order_penunjang_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "hasil_penunjang" (
    "id" UUID NOT NULL,
    "booking_id" UUID NOT NULL,
    "judul" TEXT NOT NULL,
    "ringkasan" TEXT,
    "lokasi_file" TEXT NOT NULL,
    "status" "StatusHasil" NOT NULL DEFAULT 'DRAF',
    "diunggah_oleh" UUID,
    "divalidasi_oleh" UUID,
    "terbit_pada" TIMESTAMP(3),
    "dibuat_pada" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "hasil_penunjang_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "jadwal_hd" (
    "id" UUID NOT NULL,
    "pasien_id" UUID NOT NULL,
    "hari" INTEGER[],
    "shift" "ShiftHd" NOT NULL,
    "mesin" TEXT,
    "mulai" DATE NOT NULL,
    "aktif" BOOLEAN NOT NULL DEFAULT true,
    "dibuat_pada" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "jadwal_hd_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "paket_terapi" (
    "id" UUID NOT NULL,
    "pasien_id" UUID NOT NULL,
    "layanan_id" UUID NOT NULL,
    "dokter_id" UUID,
    "jumlah_sesi" INTEGER NOT NULL,
    "sesi_terpakai" INTEGER NOT NULL DEFAULT 0,
    "berlaku_sampai" DATE,
    "dibuat_pada" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "paket_terapi_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "pembayaran" (
    "id" UUID NOT NULL,
    "booking_id" UUID NOT NULL,
    "jumlah" INTEGER NOT NULL,
    "metode" "MetodeBayar",
    "status" "StatusPembayaran" NOT NULL DEFAULT 'MENUNGGU',
    "referensi" TEXT,
    "kode_bayar" TEXT,
    "kedaluwarsa_pada" TIMESTAMP(3) NOT NULL,
    "dibayar_pada" TIMESTAMP(3),
    "refund_pada" TIMESTAMP(3),
    "dibuat_pada" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "diubah_pada" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "pembayaran_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "antrean_loket" (
    "id" UUID NOT NULL,
    "tanggal" DATE NOT NULL,
    "nomor" TEXT NOT NULL,
    "urutan" INTEGER NOT NULL,
    "keperluan" TEXT NOT NULL,
    "booking_id" UUID,
    "loket" TEXT,
    "status" "StatusAntreanLoket" NOT NULL DEFAULT 'MENUNGGU',
    "dipanggil_pada" TIMESTAMP(3),
    "selesai_pada" TIMESTAMP(3),
    "dibuat_pada" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "antrean_loket_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "survei" (
    "id" UUID NOT NULL,
    "booking_id" UUID NOT NULL,
    "nilai" INTEGER NOT NULL,
    "komentar" TEXT,
    "dibuat_pada" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "survei_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "template_notifikasi" (
    "id" UUID NOT NULL,
    "kode" TEXT NOT NULL,
    "kanal" "KanalNotifikasi" NOT NULL,
    "judul" TEXT NOT NULL,
    "isi" TEXT NOT NULL,
    "aktif" BOOLEAN NOT NULL DEFAULT true,
    "diubah_pada" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "template_notifikasi_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "notifikasi" (
    "id" UUID NOT NULL,
    "akun_id" UUID,
    "booking_id" UUID,
    "kanal" "KanalNotifikasi" NOT NULL,
    "tujuan" TEXT NOT NULL,
    "template_kode" TEXT,
    "judul" TEXT NOT NULL,
    "isi" TEXT NOT NULL,
    "status" "StatusNotifikasi" NOT NULL DEFAULT 'ANTRE',
    "dikirim_pada" TIMESTAMP(3),
    "dibaca_pada" TIMESTAMP(3),
    "dibuat_pada" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "notifikasi_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "petugas" (
    "id" UUID NOT NULL,
    "username" TEXT NOT NULL,
    "nama" TEXT NOT NULL,
    "hash_kata_sandi" TEXT NOT NULL,
    "peran" "PeranPetugas" NOT NULL,
    "poli_id" UUID,
    "unit_penunjang_id" UUID,
    "aktif" BOOLEAN NOT NULL DEFAULT true,
    "terakhir_masuk" TIMESTAMP(3),
    "dibuat_pada" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "diubah_pada" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "petugas_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "audit_log" (
    "id" UUID NOT NULL,
    "petugas_id" UUID,
    "akun_id" UUID,
    "aksi" TEXT NOT NULL,
    "entitas" TEXT NOT NULL,
    "entitas_id" TEXT,
    "sebelum" JSONB,
    "sesudah" JSONB,
    "ip" TEXT,
    "waktu" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "audit_log_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "log_integrasi" (
    "id" UUID NOT NULL,
    "adapter" TEXT NOT NULL,
    "operasi" TEXT NOT NULL,
    "mode" "ModeIntegrasi" NOT NULL,
    "request" JSONB,
    "response" JSONB,
    "status" "StatusLogIntegrasi" NOT NULL,
    "pesan_galat" TEXT,
    "durasi_ms" INTEGER NOT NULL,
    "percobaan_ke" INTEGER NOT NULL DEFAULT 1,
    "booking_id" UUID,
    "waktu" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "log_integrasi_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "pengaturan" (
    "kunci" TEXT NOT NULL,
    "nilai" JSONB NOT NULL,
    "keterangan" TEXT NOT NULL,
    "diubah_pada" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "pengaturan_pkey" PRIMARY KEY ("kunci")
);

-- CreateTable
CREATE TABLE "kelas_kamar" (
    "id" UUID NOT NULL,
    "kode" TEXT NOT NULL,
    "nama" TEXT NOT NULL,
    "fasilitas" TEXT[],
    "total_bed" INTEGER NOT NULL,
    "terisi" INTEGER NOT NULL,
    "tarif_mulai" INTEGER,
    "urutan" INTEGER NOT NULL DEFAULT 0,
    "diubah_pada" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "kelas_kamar_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sim_pasien_simrs" (
    "no_rm" TEXT NOT NULL,
    "nik" TEXT,
    "no_bpjs" TEXT,
    "nama" TEXT NOT NULL,
    "tempat_lahir" TEXT,
    "tgl_lahir" DATE NOT NULL,
    "jenis_kelamin" "JenisKelamin" NOT NULL,
    "alamat" TEXT,
    "no_hp" TEXT,
    "golongan_darah" TEXT,
    "kunjungan_terakhir" DATE,

    CONSTRAINT "sim_pasien_simrs_pkey" PRIMARY KEY ("no_rm")
);

-- CreateTable
CREATE TABLE "sim_peserta_bpjs" (
    "no_kartu" TEXT NOT NULL,
    "nik" TEXT NOT NULL,
    "nama" TEXT NOT NULL,
    "tgl_lahir" DATE NOT NULL,
    "jenis_kelamin" "JenisKelamin" NOT NULL,
    "status" "StatusPesertaBpjs" NOT NULL,
    "keterangan_status" TEXT,
    "kelas" INTEGER NOT NULL,
    "jenis_peserta" TEXT NOT NULL,
    "faskes_tk1" TEXT NOT NULL,

    CONSTRAINT "sim_peserta_bpjs_pkey" PRIMARY KEY ("no_kartu")
);

-- CreateTable
CREATE TABLE "sim_rujukan" (
    "no_rujukan" TEXT NOT NULL,
    "no_kartu" TEXT NOT NULL,
    "jenis" "JenisRujukan" NOT NULL,
    "tgl_rujukan" DATE NOT NULL,
    "poli_tujuan" TEXT NOT NULL,
    "diagnosa_kode" TEXT NOT NULL,
    "diagnosa_nama" TEXT NOT NULL,
    "asal_faskes" TEXT NOT NULL,
    "tgl_rencana" DATE,

    CONSTRAINT "sim_rujukan_pkey" PRIMARY KEY ("no_rujukan")
);

-- CreateIndex
CREATE UNIQUE INDEX "akun_no_hp_key" ON "akun"("no_hp");

-- CreateIndex
CREATE INDEX "otp_no_hp_dibuat_pada_idx" ON "otp"("no_hp", "dibuat_pada");

-- CreateIndex
CREATE UNIQUE INDEX "sesi_login_token_hash_key" ON "sesi_login"("token_hash");

-- CreateIndex
CREATE UNIQUE INDEX "pasien_no_rm_key" ON "pasien"("no_rm");

-- CreateIndex
CREATE INDEX "pasien_nik_idx" ON "pasien"("nik");

-- CreateIndex
CREATE INDEX "pasien_no_bpjs_idx" ON "pasien"("no_bpjs");

-- CreateIndex
CREATE INDEX "pasien_nama_idx" ON "pasien"("nama");

-- CreateIndex
CREATE UNIQUE INDEX "poli_kode_key" ON "poli"("kode");

-- CreateIndex
CREATE UNIQUE INDEX "poli_slug_key" ON "poli"("slug");

-- CreateIndex
CREATE INDEX "jadwal_praktik_poli_id_hari_idx" ON "jadwal_praktik"("poli_id", "hari");

-- CreateIndex
CREATE INDEX "jadwal_praktik_dokter_id_idx" ON "jadwal_praktik"("dokter_id");

-- CreateIndex
CREATE INDEX "sesi_praktik_tanggal_idx" ON "sesi_praktik"("tanggal");

-- CreateIndex
CREATE UNIQUE INDEX "sesi_praktik_jadwal_id_tanggal_key" ON "sesi_praktik"("jadwal_id", "tanggal");

-- CreateIndex
CREATE INDEX "cuti_dokter_dokter_id_tanggal_mulai_idx" ON "cuti_dokter"("dokter_id", "tanggal_mulai");

-- CreateIndex
CREATE UNIQUE INDEX "hari_libur_tanggal_key" ON "hari_libur"("tanggal");

-- CreateIndex
CREATE UNIQUE INDEX "unit_penunjang_kode_key" ON "unit_penunjang"("kode");

-- CreateIndex
CREATE UNIQUE INDEX "layanan_penunjang_kode_key" ON "layanan_penunjang"("kode");

-- CreateIndex
CREATE UNIQUE INDEX "slot_penunjang_unit_id_tanggal_jam_mulai_key" ON "slot_penunjang"("unit_id", "tanggal", "jam_mulai");

-- CreateIndex
CREATE UNIQUE INDEX "paket_mcu_kode_key" ON "paket_mcu"("kode");

-- CreateIndex
CREATE UNIQUE INDEX "penjamin_kode_key" ON "penjamin"("kode");

-- CreateIndex
CREATE UNIQUE INDEX "booking_kode_booking_key" ON "booking"("kode_booking");

-- CreateIndex
CREATE UNIQUE INDEX "booking_dipindah_dari_id_key" ON "booking"("dipindah_dari_id");

-- CreateIndex
CREATE INDEX "booking_tanggal_status_idx" ON "booking"("tanggal", "status");

-- CreateIndex
CREATE INDEX "booking_pasien_id_idx" ON "booking"("pasien_id");

-- CreateIndex
CREATE INDEX "booking_akun_id_idx" ON "booking"("akun_id");

-- CreateIndex
CREATE INDEX "booking_sesi_praktik_id_idx" ON "booking"("sesi_praktik_id");

-- CreateIndex
CREATE INDEX "riwayat_status_booking_id_waktu_idx" ON "riwayat_status"("booking_id", "waktu");

-- CreateIndex
CREATE UNIQUE INDEX "pembayaran_booking_id_key" ON "pembayaran"("booking_id");

-- CreateIndex
CREATE UNIQUE INDEX "pembayaran_referensi_key" ON "pembayaran"("referensi");

-- CreateIndex
CREATE UNIQUE INDEX "antrean_loket_tanggal_urutan_key" ON "antrean_loket"("tanggal", "urutan");

-- CreateIndex
CREATE UNIQUE INDEX "survei_booking_id_key" ON "survei"("booking_id");

-- CreateIndex
CREATE UNIQUE INDEX "template_notifikasi_kode_kanal_key" ON "template_notifikasi"("kode", "kanal");

-- CreateIndex
CREATE INDEX "notifikasi_akun_id_dibuat_pada_idx" ON "notifikasi"("akun_id", "dibuat_pada");

-- CreateIndex
CREATE INDEX "notifikasi_kanal_dibuat_pada_idx" ON "notifikasi"("kanal", "dibuat_pada");

-- CreateIndex
CREATE UNIQUE INDEX "petugas_username_key" ON "petugas"("username");

-- CreateIndex
CREATE INDEX "audit_log_entitas_entitas_id_idx" ON "audit_log"("entitas", "entitas_id");

-- CreateIndex
CREATE INDEX "audit_log_waktu_idx" ON "audit_log"("waktu");

-- CreateIndex
CREATE INDEX "log_integrasi_adapter_waktu_idx" ON "log_integrasi"("adapter", "waktu");

-- CreateIndex
CREATE UNIQUE INDEX "kelas_kamar_kode_key" ON "kelas_kamar"("kode");

-- CreateIndex
CREATE INDEX "sim_pasien_simrs_nik_idx" ON "sim_pasien_simrs"("nik");

-- CreateIndex
CREATE INDEX "sim_pasien_simrs_no_bpjs_idx" ON "sim_pasien_simrs"("no_bpjs");

-- CreateIndex
CREATE INDEX "sim_peserta_bpjs_nik_idx" ON "sim_peserta_bpjs"("nik");

-- CreateIndex
CREATE INDEX "sim_rujukan_no_kartu_idx" ON "sim_rujukan"("no_kartu");

-- AddForeignKey
ALTER TABLE "sesi_login" ADD CONSTRAINT "sesi_login_akun_id_fkey" FOREIGN KEY ("akun_id") REFERENCES "akun"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sesi_login" ADD CONSTRAINT "sesi_login_petugas_id_fkey" FOREIGN KEY ("petugas_id") REFERENCES "petugas"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "persetujuan" ADD CONSTRAINT "persetujuan_akun_id_fkey" FOREIGN KEY ("akun_id") REFERENCES "akun"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "akun_pasien" ADD CONSTRAINT "akun_pasien_akun_id_fkey" FOREIGN KEY ("akun_id") REFERENCES "akun"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "akun_pasien" ADD CONSTRAINT "akun_pasien_pasien_id_fkey" FOREIGN KEY ("pasien_id") REFERENCES "pasien"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "dokumen" ADD CONSTRAINT "dokumen_pasien_id_fkey" FOREIGN KEY ("pasien_id") REFERENCES "pasien"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "dokumen" ADD CONSTRAINT "dokumen_booking_id_fkey" FOREIGN KEY ("booking_id") REFERENCES "booking"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "jadwal_praktik" ADD CONSTRAINT "jadwal_praktik_dokter_id_fkey" FOREIGN KEY ("dokter_id") REFERENCES "dokter"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "jadwal_praktik" ADD CONSTRAINT "jadwal_praktik_poli_id_fkey" FOREIGN KEY ("poli_id") REFERENCES "poli"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sesi_praktik" ADD CONSTRAINT "sesi_praktik_jadwal_id_fkey" FOREIGN KEY ("jadwal_id") REFERENCES "jadwal_praktik"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sesi_praktik" ADD CONSTRAINT "sesi_praktik_dokter_pengganti_id_fkey" FOREIGN KEY ("dokter_pengganti_id") REFERENCES "dokter"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cuti_dokter" ADD CONSTRAINT "cuti_dokter_dokter_id_fkey" FOREIGN KEY ("dokter_id") REFERENCES "dokter"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cuti_dokter" ADD CONSTRAINT "cuti_dokter_dokter_pengganti_id_fkey" FOREIGN KEY ("dokter_pengganti_id") REFERENCES "dokter"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cuti_dokter" ADD CONSTRAINT "cuti_dokter_jadwal_id_fkey" FOREIGN KEY ("jadwal_id") REFERENCES "jadwal_praktik"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "layanan_penunjang" ADD CONSTRAINT "layanan_penunjang_unit_id_fkey" FOREIGN KEY ("unit_id") REFERENCES "unit_penunjang"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "slot_penunjang" ADD CONSTRAINT "slot_penunjang_unit_id_fkey" FOREIGN KEY ("unit_id") REFERENCES "unit_penunjang"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "paket_mcu_item" ADD CONSTRAINT "paket_mcu_item_paket_id_fkey" FOREIGN KEY ("paket_id") REFERENCES "paket_mcu"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "paket_mcu_item" ADD CONSTRAINT "paket_mcu_item_layanan_id_fkey" FOREIGN KEY ("layanan_id") REFERENCES "layanan_penunjang"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "booking" ADD CONSTRAINT "booking_pasien_id_fkey" FOREIGN KEY ("pasien_id") REFERENCES "pasien"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "booking" ADD CONSTRAINT "booking_akun_id_fkey" FOREIGN KEY ("akun_id") REFERENCES "akun"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "booking" ADD CONSTRAINT "booking_sesi_praktik_id_fkey" FOREIGN KEY ("sesi_praktik_id") REFERENCES "sesi_praktik"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "booking" ADD CONSTRAINT "booking_slot_penunjang_id_fkey" FOREIGN KEY ("slot_penunjang_id") REFERENCES "slot_penunjang"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "booking" ADD CONSTRAINT "booking_paket_mcu_id_fkey" FOREIGN KEY ("paket_mcu_id") REFERENCES "paket_mcu"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "booking" ADD CONSTRAINT "booking_penjamin_id_fkey" FOREIGN KEY ("penjamin_id") REFERENCES "penjamin"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "booking" ADD CONSTRAINT "booking_dipindah_dari_id_fkey" FOREIGN KEY ("dipindah_dari_id") REFERENCES "booking"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "booking_item" ADD CONSTRAINT "booking_item_booking_id_fkey" FOREIGN KEY ("booking_id") REFERENCES "booking"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "booking_item" ADD CONSTRAINT "booking_item_layanan_id_fkey" FOREIGN KEY ("layanan_id") REFERENCES "layanan_penunjang"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "riwayat_status" ADD CONSTRAINT "riwayat_status_booking_id_fkey" FOREIGN KEY ("booking_id") REFERENCES "booking"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "order_penunjang" ADD CONSTRAINT "order_penunjang_pasien_id_fkey" FOREIGN KEY ("pasien_id") REFERENCES "pasien"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "order_penunjang" ADD CONSTRAINT "order_penunjang_booking_asal_id_fkey" FOREIGN KEY ("booking_asal_id") REFERENCES "booking"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "order_penunjang" ADD CONSTRAINT "order_penunjang_booking_tujuan_id_fkey" FOREIGN KEY ("booking_tujuan_id") REFERENCES "booking"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "order_penunjang" ADD CONSTRAINT "order_penunjang_layanan_id_fkey" FOREIGN KEY ("layanan_id") REFERENCES "layanan_penunjang"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "order_penunjang" ADD CONSTRAINT "order_penunjang_dokter_id_fkey" FOREIGN KEY ("dokter_id") REFERENCES "dokter"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "hasil_penunjang" ADD CONSTRAINT "hasil_penunjang_booking_id_fkey" FOREIGN KEY ("booking_id") REFERENCES "booking"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "jadwal_hd" ADD CONSTRAINT "jadwal_hd_pasien_id_fkey" FOREIGN KEY ("pasien_id") REFERENCES "pasien"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "paket_terapi" ADD CONSTRAINT "paket_terapi_pasien_id_fkey" FOREIGN KEY ("pasien_id") REFERENCES "pasien"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "paket_terapi" ADD CONSTRAINT "paket_terapi_layanan_id_fkey" FOREIGN KEY ("layanan_id") REFERENCES "layanan_penunjang"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "paket_terapi" ADD CONSTRAINT "paket_terapi_dokter_id_fkey" FOREIGN KEY ("dokter_id") REFERENCES "dokter"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pembayaran" ADD CONSTRAINT "pembayaran_booking_id_fkey" FOREIGN KEY ("booking_id") REFERENCES "booking"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "antrean_loket" ADD CONSTRAINT "antrean_loket_booking_id_fkey" FOREIGN KEY ("booking_id") REFERENCES "booking"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "survei" ADD CONSTRAINT "survei_booking_id_fkey" FOREIGN KEY ("booking_id") REFERENCES "booking"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notifikasi" ADD CONSTRAINT "notifikasi_akun_id_fkey" FOREIGN KEY ("akun_id") REFERENCES "akun"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notifikasi" ADD CONSTRAINT "notifikasi_booking_id_fkey" FOREIGN KEY ("booking_id") REFERENCES "booking"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "petugas" ADD CONSTRAINT "petugas_poli_id_fkey" FOREIGN KEY ("poli_id") REFERENCES "poli"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "petugas" ADD CONSTRAINT "petugas_unit_penunjang_id_fkey" FOREIGN KEY ("unit_penunjang_id") REFERENCES "unit_penunjang"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "audit_log" ADD CONSTRAINT "audit_log_petugas_id_fkey" FOREIGN KEY ("petugas_id") REFERENCES "petugas"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sim_rujukan" ADD CONSTRAINT "sim_rujukan_no_kartu_fkey" FOREIGN KEY ("no_kartu") REFERENCES "sim_peserta_bpjs"("no_kartu") ON DELETE RESTRICT ON UPDATE CASCADE;
