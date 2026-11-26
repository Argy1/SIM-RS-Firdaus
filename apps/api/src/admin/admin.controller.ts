import { Controller, Get, HttpCode, Param, ParseUUIDPipe, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { z } from 'zod';
import { HanyaPetugas, PenggunaSaatIni, type PenggunaPetugas } from '../auth/dekorator';
import { BodyZod, QueryZod } from '../common/zod';
import { AdminService } from './admin.service';

const tgl = z.iso.date({ error: 'Format tanggal YYYY-MM-DD' });
const CutiSkema = z.object({
  dokterId: z.uuid(),
  mulai: tgl,
  selesai: tgl,
  alasan: z.string().trim().min(3, 'Tuliskan alasan cuti').max(200),
});
const PratinjauSkema = CutiSkema.omit({ alasan: true });

@ApiTags('Admin')
@ApiBearerAuth()
@HanyaPetugas()
@Controller('admin')
export class AdminController {
  constructor(private readonly admin: AdminService) {}

  @Get('ringkasan')
  @ApiOperation({ summary: 'Ringkasan hari ini untuk manajemen: struk harian, per jam, beban poli, perlu perhatian' })
  ringkasan() {
    return this.admin.ringkasan();
  }

  @Get('cari')
  @ApiOperation({ summary: 'Cari booking (kode, nama, NIK, No. RM)' })
  cari(@QueryZod(z.object({ q: z.string().default('') })) q: { q: string }) {
    return this.admin.cari(q.q);
  }

  @Get('loket')
  @HanyaPetugas('ADMISI')
  @ApiOperation({ summary: 'Tugas loket admisi: pasien ganda, pasien baru, check-in gagal di kiosk' })
  loket() {
    return this.admin.loket();
  }

  @Post('pasien/:id/verifikasi')
  @HttpCode(200)
  @HanyaPetugas('ADMISI')
  @ApiOperation({ summary: 'Verifikasi pasien: baru → dibuatkan No. RM; ganda → pilih No. RM' })
  verifikasi(
    @Param('id', ParseUUIDPipe) id: string,
    @BodyZod(z.object({ noRm: z.string().trim().max(20).optional() })) b: { noRm?: string },
    @PenggunaSaatIni() p: PenggunaPetugas,
  ) {
    return this.admin.verifikasi(id, b.noRm, p.sub);
  }

  @Get('jadwal/:poli')
  @ApiOperation({ summary: 'Jadwal mingguan satu poli beserta status sesi & cuti' })
  jadwal(@Param('poli') poli: string, @QueryZod(z.object({ mulai: tgl.optional() })) q: { mulai?: string }) {
    return this.admin.jadwalMingguan(poli, q.mulai);
  }

  @Get('dokter/:poli')
  @ApiOperation({ summary: 'Dokter yang praktik di satu poli' })
  dokter(@Param('poli') poli: string) {
    return this.admin.dokterPoli(poli);
  }

  @Post('cuti/pratinjau')
  @HttpCode(200)
  @HanyaPetugas('ADMISI', 'MANAJEMEN')
  @ApiOperation({ summary: 'Pasien yang terdampak bila dokter cuti pada rentang tanggal' })
  pratinjau(@BodyZod(PratinjauSkema) b: z.infer<typeof PratinjauSkema>) {
    return this.admin.pratinjauCuti(b.dokterId, b.mulai, b.selesai);
  }

  @Post('cuti')
  @HanyaPetugas('ADMISI', 'MANAJEMEN')
  @ApiOperation({ summary: 'Simpan cuti: sesi ditutup, booking dibatalkan, pasien dikabari' })
  cuti(@BodyZod(CutiSkema) b: z.infer<typeof CutiSkema>, @PenggunaSaatIni() p: PenggunaPetugas) {
    return this.admin.simpanCuti(b, p.sub);
  }
}
