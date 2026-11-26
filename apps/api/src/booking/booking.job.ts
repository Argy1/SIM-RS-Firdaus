import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { PrismaService } from '../prisma/prisma.service';
import { PengaturanService } from '../common/pengaturan.service';
import { hariIniRs, sekarang as jamSekarang, waktuRs } from '../common/waktu';
import { PencatatTugas } from '../integrasi/tugas.service';
import { StatusService } from './status.service';

/**
 * Tugas berkala booking:
 * - sesi yang sudah berakhir → SELESAI; booking yang belum dilayani → TIDAK_HADIR (docs/03 §3);
 * - akun dengan terlalu banyak tidak hadir → booking online diblok sementara (docs/03 §4).
 */
@Injectable()
export class BookingJob {
  private readonly log = new Logger('BookingJob');
  private berjalan = false;

  constructor(
    private readonly prisma: PrismaService,
    private readonly pengaturan: PengaturanService,
    private readonly status: StatusService,
    private readonly tugas: PencatatTugas,
  ) {}

  @Cron(CronExpression.EVERY_5_MINUTES)
  async jalankan() {
    if (this.berjalan) return;
    this.berjalan = true;
    try {
      await this.tugas.jalankan('tutup-sesi', async () => {
        const n = await this.tutupSesiBerakhir();
        if (n > 0) this.log.log(`${n} booking ditandai tidak hadir`);
        await this.terapkanSanksi();
        return [`${n} booking ditandai tidak hadir`, n > 0];
      });
    } finally {
      this.berjalan = false;
    }
  }

  async tutupSesiBerakhir(sekarang = jamSekarang()) {
    const sesi = await this.prisma.sesiPraktik.findMany({
      where: { tanggal: { lte: hariIniRs(sekarang) }, status: { in: ['BUKA', 'PENUH'] } },
    });
    const berakhir = sesi.filter((s) => waktuRs(s.tanggal, s.jamSelesai) < sekarang);
    let tidakHadir = 0;
    for (const s of berakhir) {
      const booking = await this.prisma.booking.findMany({
        where: { sesiPraktikId: s.id, status: { in: ['TERJADWAL', 'CHECK_IN'] } },
        include: { penjamin: true },
      });
      for (const b of booking) {
        try {
          const perubahan = await this.prisma.$transaction((tx) =>
            this.status.ubahDalamTx(tx, b, 'TIDAK_HADIR', { catatan: 'Otomatis: sesi praktik berakhir' }),
          );
          await this.status.kirimTaskBpjs(perubahan, b.penjamin.jenis === 'BPJS');
          tidakHadir++;
        } catch {
          // Status sudah berubah oleh petugas di saat yang sama; abaikan.
        }
      }
      await this.prisma.sesiPraktik.update({ where: { id: s.id }, data: { status: 'SELESAI' } });
    }
    return tidakHadir;
  }

  async terapkanSanksi() {
    const [maks, periodeHari, blokHari] = await Promise.all([
      this.pengaturan.ambil('sanksi.maks_tidak_hadir'),
      this.pengaturan.ambil('sanksi.periode_hari'),
      this.pengaturan.ambil('sanksi.blok_hari'),
    ]);
    const sejak = new Date(Date.now() - periodeHari * 86_400_000);
    const kelompok = await this.prisma.booking.groupBy({
      by: ['akunId'],
      where: { status: 'TIDAK_HADIR', akunId: { not: null }, sumber: { in: ['APP', 'WEB'] }, diubahPada: { gte: sejak } },
      _count: true,
    });
    for (const k of kelompok.filter((x) => x._count >= maks)) {
      await this.prisma.akun.updateMany({
        where: { id: k.akunId!, OR: [{ diblokirSampai: null }, { diblokirSampai: { lt: new Date() } }] },
        data: { diblokirSampai: new Date(Date.now() + blokHari * 86_400_000) },
      });
    }
  }
}
