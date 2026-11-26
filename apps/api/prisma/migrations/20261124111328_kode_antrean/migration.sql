-- Awalan nomor antrean per dokter & jenis klinik (mis. "PDA").
-- Baris lama diisi sementara dengan kode poli; seed/admin mengisi nilai sebenarnya.
ALTER TABLE "jadwal_praktik" ADD COLUMN "kode_antrean" TEXT NOT NULL DEFAULT '';
UPDATE "jadwal_praktik" j SET "kode_antrean" = p."kode" FROM "poli" p WHERE p."id" = j."poli_id";
ALTER TABLE "jadwal_praktik" ALTER COLUMN "kode_antrean" DROP DEFAULT;
