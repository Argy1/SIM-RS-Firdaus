-- CreateEnum
CREATE TYPE "StatusPermintaan" AS ENUM ('MENUNGGU', 'DISETUJUI', 'DITOLAK');

-- AlterEnum
ALTER TYPE "PeranPetugas" ADD VALUE 'DOKTER_PENUNJANG';

-- AlterEnum
ALTER TYPE "StatusHasil" ADD VALUE 'DIKEMBALIKAN';

-- AlterTable
ALTER TABLE "booking" ADD COLUMN     "dikonfirmasi_pada" TIMESTAMP(3),
ADD COLUMN     "paket_terapi_id" UUID,
ADD COLUMN     "sesi_ke" INTEGER;

-- AlterTable
ALTER TABLE "hasil_penunjang" ADD COLUMN     "alasan_kembali" TEXT,
ADD COLUMN     "catatan_dokter" TEXT,
ADD COLUMN     "diunggah_pada" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
ADD COLUMN     "divalidasi_pada" TIMESTAMP(3),
ADD COLUMN     "kesan" TEXT,
ADD COLUMN     "nama_file" TEXT NOT NULL,
ADD COLUMN     "nilai" JSONB,
ADD COLUMN     "nomor" TEXT NOT NULL,
ADD COLUMN     "validator_id" UUID;

-- CreateTable
CREATE TABLE "permintaan_tukar" (
    "id" UUID NOT NULL,
    "booking_id" UUID NOT NULL,
    "slot_tujuan_id" UUID NOT NULL,
    "alasan" TEXT,
    "status" "StatusPermintaan" NOT NULL DEFAULT 'MENUNGGU',
    "diputus_oleh" UUID,
    "diputus_pada" TIMESTAMP(3),
    "dibuat_pada" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "permintaan_tukar_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "hasil_penunjang_nomor_key" ON "hasil_penunjang"("nomor");

-- AddForeignKey
ALTER TABLE "booking" ADD CONSTRAINT "booking_paket_terapi_id_fkey" FOREIGN KEY ("paket_terapi_id") REFERENCES "paket_terapi"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "permintaan_tukar" ADD CONSTRAINT "permintaan_tukar_booking_id_fkey" FOREIGN KEY ("booking_id") REFERENCES "booking"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "permintaan_tukar" ADD CONSTRAINT "permintaan_tukar_slot_tujuan_id_fkey" FOREIGN KEY ("slot_tujuan_id") REFERENCES "slot_penunjang"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

