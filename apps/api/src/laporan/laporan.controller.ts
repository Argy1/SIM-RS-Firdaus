import { Controller, Get, Res } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import { z } from 'zod';
import { HanyaPetugas } from '../auth/dekorator';
import { QueryZod } from '../common/zod';
import { LaporanService, type Periode } from './laporan.service';

const SkemaPeriode = z.object({ periode: z.enum(['hari', '7', '30']).default('30') });

@ApiTags('Laporan')
@ApiBearerAuth()
@Controller('laporan')
export class LaporanController {
  constructor(private readonly laporan: LaporanService) {}

  @Get()
  @HanyaPetugas('MANAJEMEN', 'IT')
  @ApiOperation({ summary: 'Laporan kunjungan poli: target proyek, per hari, per poli, penjamin, sumber, tunggu, survei, per dokter' })
  ambil(@QueryZod(SkemaPeriode) q: { periode: Periode }) {
    return this.laporan.laporan(q.periode);
  }

  @Get('csv')
  @HanyaPetugas('MANAJEMEN', 'IT')
  @ApiOperation({ summary: 'Unduh CSV satu baris per kunjungan poli' })
  async csv(@QueryZod(SkemaPeriode) q: { periode: Periode }, @Res({ passthrough: true }) res: Response) {
    const { dari, sampai } = this.laporan.rentang(q.periode);
    const nama = `laporan-kunjungan-${dari.toISOString().slice(0, 10)}_${sampai.toISOString().slice(0, 10)}.csv`;
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${nama}"`);
    return this.laporan.csv(q.periode);
  }
}
