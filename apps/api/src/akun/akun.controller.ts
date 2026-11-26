import { Controller, Delete, Get, HttpCode, Ip, Param, ParseUUIDPipe, Patch, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  HubungkanPasienSkema,
  PasienBaruSkema,
  PersetujuanSkema,
  UbahAkunSkema,
  type HubungkanPasien,
  type PasienBaru,
  type UbahAkun,
} from '@firdaus/shared';
import { BodyZod } from '../common/zod';
import { HanyaPasien, PenggunaSaatIni, type PenggunaAkun } from '../auth/dekorator';
import { AkunService } from './akun.service';

@ApiTags('Akun & Keluarga')
@ApiBearerAuth()
@HanyaPasien()
@Controller('akun')
export class AkunController {
  constructor(private readonly akun: AkunService) {}

  @Get('saya')
  @ApiOperation({ summary: 'Data akun yang sedang masuk' })
  saya(@PenggunaSaatIni() p: PenggunaAkun) {
    return this.akun.saya(p.sub);
  }

  @Patch('saya')
  @ApiOperation({ summary: 'Ubah nama/email/push token' })
  ubah(@PenggunaSaatIni() p: PenggunaAkun, @BodyZod(UbahAkunSkema) b: UbahAkun) {
    return this.akun.ubah(p.sub, b);
  }

  @Post('persetujuan')
  @HttpCode(200)
  @ApiOperation({ summary: 'Setujui kebijakan privasi (UU PDP)' })
  setuju(@PenggunaSaatIni() p: PenggunaAkun, @BodyZod(PersetujuanSkema) b: { versi: string }, @Ip() ip: string) {
    return this.akun.setuju(p.sub, b.versi, ip);
  }

  @Get('pasien')
  @ApiOperation({ summary: 'Daftar pasien (keluarga) yang dikelola akun' })
  daftarPasien(@PenggunaSaatIni() p: PenggunaAkun) {
    return this.akun.daftarPasien(p.sub);
  }

  @Post('pasien/hubungkan')
  @ApiOperation({ summary: 'Hubungkan pasien lama lewat NIK / No. RM / No. BPJS + tanggal lahir' })
  hubungkan(@PenggunaSaatIni() p: PenggunaAkun, @BodyZod(HubungkanPasienSkema) b: HubungkanPasien) {
    return this.akun.hubungkan(p.sub, b);
  }

  @Post('pasien/baru')
  @ApiOperation({ summary: 'Daftarkan pasien yang belum pernah berobat' })
  pasienBaru(@PenggunaSaatIni() p: PenggunaAkun, @BodyZod(PasienBaruSkema) b: PasienBaru) {
    return this.akun.pasienBaru(p.sub, b);
  }

  @Delete('pasien/:id')
  @HttpCode(204)
  @ApiOperation({ summary: 'Hapus pasien dari daftar keluarga (data rekam medis tidak terhapus)' })
  lepas(@PenggunaSaatIni() p: PenggunaAkun, @Param('id', ParseUUIDPipe) id: string) {
    return this.akun.lepas(p.sub, id);
  }

  @Get('pasien/:id/bpjs')
  @ApiOperation({ summary: 'Status kepesertaan BPJS dan daftar rujukan/surat kontrol pasien' })
  bpjs(@PenggunaSaatIni() p: PenggunaAkun, @Param('id', ParseUUIDPipe) id: string) {
    return this.akun.bpjs(p.sub, id);
  }
}
