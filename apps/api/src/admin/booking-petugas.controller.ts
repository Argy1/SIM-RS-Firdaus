import { Controller, Get, HttpCode, Param, Post, Res } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import { z } from 'zod';
import { HanyaPetugas, PenggunaSaatIni, type PenggunaPetugas } from '../auth/dekorator';
import { BodyZod, QueryZod } from '../common/zod';
import { BookingService } from '../booking/booking.service';
import { BookingPetugasService, KELOMPOK_STATUS, type FilterBooking } from './booking-petugas.service';

const SkemaFilter = z.object({
  periode: z.enum(['hari', 'besok', '7', 'tanggal']).default('hari'),
  tanggal: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  jenis: z.enum(['POLI', 'LAB', 'RADIOLOGI', 'HD', 'MCU', 'REHAB']).optional(),
  status: z.enum(Object.keys(KELOMPOK_STATUS) as [string, ...string[]]).optional(),
  sumber: z.enum(['APP', 'WEB', 'LOKET', 'KIOSK', 'MOBILE_JKN']).optional(),
  q: z.string().trim().max(60).optional(),
  halaman: z.coerce.number().int().min(1).default(1),
});

@ApiTags('Admin · Booking')
@ApiBearerAuth()
@Controller('admin/booking')
export class BookingPetugasController {
  constructor(
    private readonly daftarBooking: BookingPetugasService,
    private readonly booking: BookingService,
  ) {}

  @Get()
  @HanyaPetugas()
  @ApiOperation({ summary: 'Daftar booking dengan filter tanggal, layanan, status, sumber, dan pencarian (sesuai cakupan peran)' })
  daftar(@QueryZod(SkemaFilter) f: FilterBooking, @PenggunaSaatIni() p: PenggunaPetugas) {
    return this.daftarBooking.daftar(f, p);
  }

  @Get('csv')
  @HanyaPetugas()
  @ApiOperation({ summary: 'Unduh daftar booking (filter sama) sebagai CSV' })
  async csv(@QueryZod(SkemaFilter) f: FilterBooking, @PenggunaSaatIni() p: PenggunaPetugas, @Res({ passthrough: true }) res: Response) {
    const { dari, sampai } = this.daftarBooking.rentang(f);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="booking-${dari.toISOString().slice(0, 10)}_${sampai.toISOString().slice(0, 10)}.csv"`);
    return this.daftarBooking.csv(f, p);
  }

  @Get(':kode')
  @HanyaPetugas()
  @ApiOperation({ summary: 'Detail booking: jejak status, task ID BPJS, pesan ke pasien, tindakan yang tersedia (tercatat di audit log)' })
  detail(@Param('kode') kode: string, @PenggunaSaatIni() p: PenggunaPetugas) {
    return this.daftarBooking.detail(kode, p);
  }

  @Post(':kode/batal')
  @HttpCode(200)
  @HanyaPetugas('ADMISI')
  @ApiOperation({ summary: 'Batalkan booking di loket (alasan wajib); pasien dikabari, kuota dikembalikan' })
  batal(@Param('kode') kode: string, @BodyZod(z.object({ alasan: z.string().trim().min(5).max(200) })) b: { alasan: string }, @PenggunaSaatIni() p: PenggunaPetugas) {
    return this.booking.batalOlehPetugas(kode, b.alasan, p.sub);
  }

  @Post(':kode/kirim-tagihan')
  @HttpCode(200)
  @HanyaPetugas('ADMISI')
  @ApiOperation({ summary: 'Kirim ulang tagihan pembayaran ke pasien' })
  kirimTagihan(@Param('kode') kode: string) {
    return this.booking.kirimUlangTagihan(kode);
  }

  @Post(':kode/pindah')
  @HanyaPetugas('ADMISI')
  @ApiOperation({ summary: 'Bantu pasien memilih jadwal pengganti untuk booking yang dibatalkan karena dokter cuti' })
  pindah(@Param('kode') kode: string, @BodyZod(z.object({ sesiId: z.string().uuid() })) b: { sesiId: string }, @PenggunaSaatIni() p: PenggunaPetugas) {
    return this.booking.pindahOlehPetugas(kode, b.sesiId, p.sub);
  }
}
