import { jamKeMenit, menitKeJam } from '@firdaus/shared';
import type { PrismaClient } from '../generated/prisma/client';
import { formatTanggal, hariIniRs, hariIso, tambahHari } from '../common/waktu';

/**
 * Membuat sesi praktik per tanggal dari jadwal mingguan untuk N hari ke depan.
 * Aman dijalankan berulang (sesi yang sudah ada tidak diubah). Dipakai oleh seed
 * dan nanti oleh job harian (tahap T1).
 */
export async function generateSesiPraktik(
  prisma: PrismaClient,
  opsi: { mulai?: Date; jumlahHari?: number } = {},
): Promise<number> {
  const mulai = opsi.mulai ?? hariIniRs();
  const jumlahHari = opsi.jumlahHari ?? 30;
  const akhir = tambahHari(mulai, jumlahHari - 1);

  const [jadwal, libur, cuti] = await Promise.all([
    prisma.jadwalPraktik.findMany({ where: { aktif: true, dokter: { aktif: true }, poli: { aktif: true } } }),
    prisma.hariLibur.findMany({ where: { tanggal: { gte: mulai, lte: akhir } } }),
    prisma.cutiDokter.findMany({ where: { tanggalSelesai: { gte: mulai }, tanggalMulai: { lte: akhir } } }),
  ]);
  const tanggalLibur = new Set(libur.map((l) => formatTanggal(l.tanggal)));

  const data = [];
  for (let i = 0; i < jumlahHari; i++) {
    const t = tambahHari(mulai, i);
    const hari = hariIso(t);
    const libur = tanggalLibur.has(formatTanggal(t));
    for (const j of jadwal.filter((x) => x.hari === hari)) {
      const sedangCuti = cuti.some(
        (c) =>
          c.dokterId === j.dokterId &&
          (c.jadwalId === null || c.jadwalId === j.id) &&
          c.tanggalMulai <= t &&
          c.tanggalSelesai >= t,
      );
      data.push({
        jadwalId: j.id,
        tanggal: t,
        jamMulai: j.jamMulai,
        jamSelesai: j.jamSelesai,
        kuotaJkn: j.kuotaJkn,
        kuotaNonJkn: j.kuotaNonJkn,
        status: libur ? ('LIBUR' as const) : sedangCuti ? ('CUTI' as const) : ('BUKA' as const),
      });
    }
  }
  const hasil = await prisma.sesiPraktik.createMany({ data, skipDuplicates: true });
  return hasil.count;
}

/** Membuat slot penunjang (per jam atau satu kuota harian) untuk N hari ke depan. */
export async function generateSlotPenunjang(
  prisma: PrismaClient,
  opsi: { mulai?: Date; jumlahHari?: number } = {},
): Promise<number> {
  const mulai = opsi.mulai ?? hariIniRs();
  const jumlahHari = opsi.jumlahHari ?? 30;
  const akhir = tambahHari(mulai, jumlahHari - 1);

  const [unit, libur] = await Promise.all([
    prisma.unitPenunjang.findMany({ where: { aktif: true } }),
    prisma.hariLibur.findMany({ where: { tanggal: { gte: mulai, lte: akhir } } }),
  ]);
  const tanggalLibur = new Set(libur.map((l) => formatTanggal(l.tanggal)));

  const data = [];
  for (let i = 0; i < jumlahHari; i++) {
    const t = tambahHari(mulai, i);
    const tutup = tanggalLibur.has(formatTanggal(t));
    for (const u of unit) {
      if (!u.hariBuka.includes(hariIso(t))) continue;
      const buka = jamKeMenit(u.jamBuka);
      const selesai = jamKeMenit(u.jamTutup);
      const langkah = u.tanpaSlotJam ? selesai - buka : u.durasiSlotMenit;
      for (let m = buka; m + langkah <= selesai; m += langkah) {
        data.push({
          unitId: u.id,
          tanggal: t,
          jamMulai: menitKeJam(m),
          jamSelesai: menitKeJam(m + langkah),
          kapasitas: u.kapasitasPerSlot,
          status: tutup ? ('TUTUP' as const) : ('BUKA' as const),
        });
      }
    }
  }
  const hasil = await prisma.slotPenunjang.createMany({ data, skipDuplicates: true });
  return hasil.count;
}
