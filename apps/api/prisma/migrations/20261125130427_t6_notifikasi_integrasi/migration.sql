-- CreateEnum
CREATE TYPE "StatusKirimUlang" AS ENUM ('ANTRE', 'TERKIRIM', 'PERLU_TINDAKAN');

-- CreateTable
CREATE TABLE "kirim_ulang" (
    "id" UUID NOT NULL,
    "adapter" TEXT NOT NULL,
    "operasi" TEXT NOT NULL,
    "payload" JSONB NOT NULL,
    "percobaan" INTEGER NOT NULL DEFAULT 0,
    "status" "StatusKirimUlang" NOT NULL DEFAULT 'ANTRE',
    "berikutnya_pada" TIMESTAMP(3) NOT NULL,
    "galat_terakhir" TEXT,
    "kode_booking" TEXT,
    "dibuat_pada" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "selesai_pada" TIMESTAMP(3),

    CONSTRAINT "kirim_ulang_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "gangguan_integrasi" (
    "id" UUID NOT NULL,
    "adapter" TEXT NOT NULL,
    "mulai" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "sampai" TIMESTAMP(3) NOT NULL,
    "oleh_petugas_id" UUID,

    CONSTRAINT "gangguan_integrasi_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "riwayat_tugas" (
    "id" UUID NOT NULL,
    "tugas" TEXT NOT NULL,
    "mulai" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "durasi_ms" INTEGER NOT NULL,
    "berhasil" BOOLEAN NOT NULL,
    "hasil" TEXT NOT NULL,

    CONSTRAINT "riwayat_tugas_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "kirim_ulang_status_berikutnya_pada_idx" ON "kirim_ulang"("status", "berikutnya_pada");

-- CreateIndex
CREATE INDEX "gangguan_integrasi_adapter_sampai_idx" ON "gangguan_integrasi"("adapter", "sampai");

-- CreateIndex
CREATE INDEX "riwayat_tugas_tugas_mulai_idx" ON "riwayat_tugas"("tugas", "mulai");
