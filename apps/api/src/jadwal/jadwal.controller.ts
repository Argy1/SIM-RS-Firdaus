import { Controller, Get, Param, ParseUUIDPipe } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { KetersediaanSkema, type Ketersediaan } from '@firdaus/shared';
import { Publik } from '../auth/dekorator';
import { QueryZod } from '../common/zod';
import { JadwalService } from './jadwal.service';

@ApiTags('Jadwal')
@Publik()
@Controller()
export class JadwalController {
  constructor(private readonly jadwal: JadwalService) {}

  @Get('jadwal/ketersediaan')
  @ApiOperation({
    summary: 'Sesi dokter per tanggal beserta sisa kuota online',
    description: 'Default 14 hari mulai hari ini. Isi "penjamin" (mis. BPJS) agar sisa kuota sesuai jenis JKN / non-JKN.',
  })
  ketersediaan(@QueryZod(KetersediaanSkema) q: Ketersediaan) {
    return this.jadwal.ketersediaan(q);
  }

  @Get('dokter/:id')
  @ApiOperation({ summary: 'Profil dokter dan jadwal mingguan di semua poli' })
  dokter(@Param('id', ParseUUIDPipe) id: string) {
    return this.jadwal.dokter(id);
  }
}
