import { Controller, Get, HttpCode, Param, ParseIntPipe, ParseUUIDPipe, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { z } from 'zod';
import { HanyaPetugas, PenggunaSaatIni, Publik, type PenggunaPetugas } from '../auth/dekorator';
import { BodyZod } from '../common/zod';
import { AntreanService } from './antrean.service';

const PERAN_ANTREAN = ['PERAWAT_POLI', 'ADMISI'] as const;
const KodeSkema = z.object({ kode: z.string().trim().min(4, 'Masukkan kode booking').max(20) });

@ApiTags('Admin · Antrean poli')
@ApiBearerAuth()
@Controller('admin/antrean')
export class AntreanController {
  constructor(private readonly antrean: AntreanService) {}

  @Get(':poli')
  @HanyaPetugas()
  @ApiOperation({ summary: 'Papan antrean satu poli hari ini: sesi, nomor dipanggil, dan karcis per lajur' })
  papan(@Param('poli') poli: string) {
    return this.antrean.papan(poli);
  }

  @Post('sesi/:id/panggil-berikutnya')
  @HttpCode(200)
  @HanyaPetugas(...PERAN_ANTREAN)
  @ApiOperation({ summary: 'Panggil pasien berikutnya yang sudah check-in' })
  panggil(@Param('id', ParseUUIDPipe) id: string, @PenggunaSaatIni() p: PenggunaPetugas) {
    return this.antrean.panggilBerikutnya(id, p.sub);
  }

  @Post('booking/:kode/panggil-ulang')
  @HttpCode(200)
  @HanyaPetugas(...PERAN_ANTREAN)
  @ApiOperation({ summary: 'Panggil ulang pasien yang sedang dipanggil (suara diulang di TV)' })
  panggilUlang(@Param('kode') kode: string, @PenggunaSaatIni() p: PenggunaPetugas) {
    return this.antrean.panggilUlang(kode, p.sub);
  }

  @Post('booking/:kode/lewati')
  @HttpCode(200)
  @HanyaPetugas(...PERAN_ANTREAN)
  @ApiOperation({ summary: 'Pasien tidak ada: kembalikan ke antrean, disisipkan 3 nomor kemudian' })
  lewati(@Param('kode') kode: string, @PenggunaSaatIni() p: PenggunaPetugas) {
    return this.antrean.lewati(kode, p.sub);
  }

  @Post('booking/:kode/layani')
  @HttpCode(200)
  @HanyaPetugas(...PERAN_ANTREAN)
  @ApiOperation({ summary: 'Pasien masuk ruang periksa (task ID 4)' })
  layani(@Param('kode') kode: string, @PenggunaSaatIni() p: PenggunaPetugas) {
    return this.antrean.ubah(kode, 'DILAYANI', p.sub);
  }

  @Post('booking/:kode/selesai')
  @HttpCode(200)
  @HanyaPetugas(...PERAN_ANTREAN)
  @ApiOperation({ summary: 'Pemeriksaan selesai (task ID 5)' })
  selesai(@Param('kode') kode: string, @PenggunaSaatIni() p: PenggunaPetugas) {
    return this.antrean.ubah(kode, 'SELESAI', p.sub);
  }

  @Post('booking/:kode/tidak-hadir')
  @HttpCode(200)
  @HanyaPetugas(...PERAN_ANTREAN)
  @ApiOperation({ summary: 'Tandai pasien tidak hadir' })
  tidakHadir(@Param('kode') kode: string, @PenggunaSaatIni() p: PenggunaPetugas) {
    return this.antrean.ubah(kode, 'TIDAK_HADIR', p.sub);
  }

  @Post('booking/:kode/check-in')
  @HttpCode(200)
  @HanyaPetugas('ADMISI', 'PERAWAT_POLI')
  @ApiOperation({ summary: 'Check-in di loket (boleh di luar jendela waktu kiosk)' })
  checkInLoket(@Param('kode') kode: string, @PenggunaSaatIni() p: PenggunaPetugas) {
    return this.antrean.checkIn(kode, 'LOKET', { petugasId: p.sub });
  }
}

/** Kiosk check-in di lobi. Terbuka tanpa login (perangkat milik RS). */
@ApiTags('Kiosk')
@Publik()
@Controller('kiosk')
export class KioskController {
  constructor(private readonly antrean: AntreanService) {}

  @Post('cari')
  @HttpCode(200)
  @ApiOperation({ summary: 'Cari booking dari kode/QR untuk layar konfirmasi' })
  cari(@BodyZod(KodeSkema) b: { kode: string }) {
    return this.antrean.cariUntukKiosk(b.kode);
  }

  @Post('check-in')
  @HttpCode(200)
  @ApiOperation({ summary: 'Check-in: booking → CHECK_IN, SEP untuk BPJS, nomor & ruang untuk dicetak' })
  checkIn(@BodyZod(KodeSkema) b: { kode: string }) {
    return this.antrean.checkIn(b.kode, 'KIOSK');
  }
}

/** Display TV ruang tunggu, per lantai. */
@ApiTags('Display')
@Publik()
@Controller('display')
export class DisplayController {
  constructor(private readonly antrean: AntreanService) {}

  @Get('lantai/:lantai')
  @ApiOperation({ summary: 'Nomor yang sedang dipanggil & berikutnya untuk semua poli di satu lantai' })
  display(@Param('lantai', ParseIntPipe) lantai: number) {
    return this.antrean.display(lantai);
  }
}
