import { Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { PrismaService } from '../prisma/prisma.service';
import { ZONA_RS } from '../common/waktu';
import { PengaturanService } from '../common/pengaturan.service';
import { PencatatTugas } from '../integrasi/tugas.service';
import { generateSesiPraktik, generateSlotPenunjang } from './generator';

/** Menjaga sesi praktik & slot penunjang selalu tersedia N hari ke depan. */
@Injectable()
export class JadwalJob implements OnApplicationBootstrap {
  private readonly log = new Logger('JadwalJob');

  constructor(
    private readonly prisma: PrismaService,
    private readonly pengaturan: PengaturanService,
    private readonly tugas: PencatatTugas,
  ) {}

  onApplicationBootstrap() {
    void this.buatSesi();
  }

  @Cron('5 0 * * *', { timeZone: ZONA_RS })
  async buatSesi() {
    await this.tugas.jalankan('sesi-praktik', async () => {
      const jumlahHari = (await this.pengaturan.ambil('booking.hari_ke_depan')) + 1;
      const sesi = await generateSesiPraktik(this.prisma, { jumlahHari });
      const slot = await generateSlotPenunjang(this.prisma, { jumlahHari });
      if (sesi || slot) this.log.log(`Sesi baru: ${sesi}, slot penunjang baru: ${slot}`);
      return [`${sesi} sesi, ${slot} slot penunjang baru`, true];
    });
  }
}
