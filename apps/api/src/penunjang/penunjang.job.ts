import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { PrismaService } from '../prisma/prisma.service';
import { PencatatTugas } from '../integrasi/tugas.service';
import { generateBookingHd } from './unit.service';

/** Tugas harian: jadwal rutin hemodialisa diperpanjang 14 hari ke depan. */
@Injectable()
export class PenunjangJob {
  private readonly log = new Logger('PenunjangJob');

  constructor(
    private readonly prisma: PrismaService,
    private readonly tugas: PencatatTugas,
  ) {}

  @Cron('15 0 * * *', { timeZone: 'Asia/Jakarta' })
  async perpanjangHd() {
    await this.tugas.jalankan('slot-hd', async () => {
      const n = await generateBookingHd(this.prisma);
      if (n) this.log.log(`${n} jadwal HD rutin dibuat`);
      return [`${n} jadwal HD rutin dibuat`, true];
    });
  }
}
