import type { PrismaClient, StatusBooking } from '../generated/prisma/client';

type Posisi = { sesiPraktikId: string | null; status: StatusBooking; urutan: number | null; urutanPanggil: number | null };

/**
 * Jumlah pasien yang akan dipanggil sebelum booking ini. Satu aturan untuk kiosk, karcis
 * di HP, dan pemberitahuan "giliran sebentar lagi":
 * - sudah check-in: pasien check-in lain yang urutan panggilnya lebih dulu (yang sedang
 *   dipanggil/diperiksa tidak dihitung, yang belum datang akan dilewati perawat);
 * - belum check-in: perkiraan dari semua yang terdaftar lebih dulu dan belum dipanggil;
 * - sedang dipanggil/diperiksa: 0.
 */
export async function hitungDiDepan(prisma: Pick<PrismaClient, 'booking'>, b: Posisi): Promise<number> {
  if (!b.sesiPraktikId || b.urutan == null) return 0;
  if (b.status === 'CHECK_IN') {
    return prisma.booking.count({
      where: { sesiPraktikId: b.sesiPraktikId, status: 'CHECK_IN', urutanPanggil: { lt: b.urutanPanggil ?? b.urutan * 10 } },
    });
  }
  if (b.status === 'TERJADWAL') {
    return prisma.booking.count({
      where: { sesiPraktikId: b.sesiPraktikId, status: { in: ['TERJADWAL', 'CHECK_IN'] }, urutan: { lt: b.urutan } },
    });
  }
  return 0;
}
