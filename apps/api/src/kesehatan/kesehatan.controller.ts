import { Controller, Get } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { APP } from '@firdaus/shared';
import { Publik } from '../auth/dekorator';
import { PrismaService } from '../prisma/prisma.service';
import { DAFTAR_ADAPTER, modeAdapter } from '../config/integrasi';
import { sekarang } from '../common/waktu';

@ApiTags('Sistem')
@Publik()
@Controller('kesehatan')
export class KesehatanController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  @ApiOperation({ summary: 'Cek API, database, dan mode adapter integrasi' })
  async cek() {
    let database = 'OK';
    try {
      await this.prisma.$queryRaw`SELECT 1`;
    } catch {
      database = 'GAGAL';
    }
    return {
      aplikasi: APP.nama,
      versi: APP.versi,
      modeDemo: APP.modeDemo,
      waktu: new Date().toISOString(),
      jamDemo: process.env.JAM_DEMO || null,
      waktuRs: sekarang().toISOString(),
      database,
      integrasi: DAFTAR_ADAPTER.map((a) => ({ nama: a.nama, mode: modeAdapter(a.kunci) })),
    };
  }
}
