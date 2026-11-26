import { Controller, Get, Headers, HttpCode, Param, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiHeader, ApiOperation, ApiTags } from '@nestjs/swagger';
import { z } from 'zod';
import {
  BatalBookingSkema,
  BuatBookingPoliSkema,
  UbahJadwalSkema,
  type BatalBooking,
  type BuatBookingPoli,
  type UbahJadwal,
} from '@firdaus/shared';
import { BodyZod, QueryZod } from '../common/zod';
import { HanyaPasien, PenggunaSaatIni, type PenggunaAkun } from '../auth/dekorator';
import { BookingService } from './booking.service';

@ApiTags('Booking')
@ApiBearerAuth()
@HanyaPasien()
@Controller('booking')
export class BookingController {
  constructor(private readonly booking: BookingService) {}

  @Post('poli')
  @ApiHeader({ name: 'X-Sumber', required: false, description: 'APP (app Android) atau WEB (web pasien). Default WEB.' })
  @ApiOperation({ summary: 'Daftar ke poli: kuota dikunci, nomor antrean & kode booking dibuat, notifikasi dikirim' })
  buatPoli(@PenggunaSaatIni() p: PenggunaAkun, @BodyZod(BuatBookingPoliSkema) b: BuatBookingPoli, @Headers('x-sumber') sumber?: string) {
    return this.booking.buatPoli(p.sub, b, sumber?.toUpperCase() === 'APP' ? 'APP' : 'WEB');
  }

  @Get()
  @ApiOperation({ summary: 'Booking milik semua pasien di akun ini' })
  daftar(
    @PenggunaSaatIni() p: PenggunaAkun,
    @QueryZod(z.object({ status: z.enum(['aktif', 'riwayat']).default('aktif') })) q: { status: 'aktif' | 'riwayat' },
  ) {
    return this.booking.daftarSaya(p.sub, q.status);
  }

  @Get(':kode')
  @ApiOperation({ summary: 'Detail booking + posisi antrean live' })
  detail(@PenggunaSaatIni() p: PenggunaAkun, @Param('kode') kode: string) {
    return this.booking.detailUntukAkun(p.sub, kode);
  }

  @Post(':kode/batal')
  @HttpCode(200)
  @ApiOperation({ summary: 'Batalkan booking (paling lambat 2 jam sebelum jadwal)' })
  batal(@PenggunaSaatIni() p: PenggunaAkun, @Param('kode') kode: string, @BodyZod(BatalBookingSkema) b: BatalBooking) {
    return this.booking.batalOlehAkun(p.sub, kode, b.alasan);
  }

  @Post(':kode/survei')
  @HttpCode(200)
  @ApiOperation({ summary: 'Survei kepuasan (bintang 1–5 + komentar) untuk kunjungan yang sudah selesai' })
  survei(
    @PenggunaSaatIni() p: PenggunaAkun,
    @Param('kode') kode: string,
    @BodyZod(z.object({ nilai: z.number().int().min(1).max(5), komentar: z.string().trim().max(600).optional() })) b: { nilai: number; komentar?: string },
  ) {
    return this.booking.survei(p.sub, kode, b.nilai, b.komentar);
  }

  @Post(':kode/ubah-jadwal')
  @HttpCode(200)
  @ApiOperation({ summary: 'Pindah ke sesi lain di poli yang sama (maks. 2 kali)' })
  ubahJadwal(@PenggunaSaatIni() p: PenggunaAkun, @Param('kode') kode: string, @BodyZod(UbahJadwalSkema) b: UbahJadwal) {
    return this.booking.ubahJadwal(p.sub, kode, b.sesiId);
  }
}
