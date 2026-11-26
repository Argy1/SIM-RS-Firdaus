import { Controller, Get, Headers, HttpCode, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  MasukPetugasSkema,
  MintaOtpSkema,
  RefreshSkema,
  VerifikasiOtpSkema,
  type MasukPetugas,
  type MintaOtp,
  type Refresh,
  type VerifikasiOtp,
} from '@firdaus/shared';
import { BodyZod } from '../common/zod';
import { PrismaService } from '../prisma/prisma.service';
import { AuthService } from './auth.service';
import { HanyaPetugas, PenggunaSaatIni, Publik, type PenggunaPetugas } from './dekorator';

@ApiTags('Auth')
@Controller('auth')
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly prisma: PrismaService,
  ) {}

  @Post('otp/minta')
  @Publik()
  @HttpCode(200)
  @ApiOperation({ summary: 'Pasien: minta kode OTP ke WhatsApp (simulasi). Di mode demo kode ikut dikembalikan.' })
  mintaOtp(@BodyZod(MintaOtpSkema) b: MintaOtp) {
    return this.auth.mintaOtp(b.noHp);
  }

  @Post('otp/verifikasi')
  @Publik()
  @HttpCode(200)
  @ApiOperation({ summary: 'Pasien: masuk dengan OTP. Akun dibuat otomatis bila nomor baru.' })
  verifikasiOtp(@BodyZod(VerifikasiOtpSkema) b: VerifikasiOtp) {
    return this.auth.verifikasiOtp(b.noHp, b.kode, b.perangkat);
  }

  @Post('petugas/masuk')
  @Publik()
  @HttpCode(200)
  @ApiOperation({ summary: 'Petugas: masuk dengan username & kata sandi' })
  masukPetugas(@BodyZod(MasukPetugasSkema) b: MasukPetugas, @Headers('user-agent') ua?: string) {
    return this.auth.masukPetugas(b, ua?.slice(0, 100));
  }

  @Get('petugas/saya')
  @ApiBearerAuth()
  @HanyaPetugas()
  @ApiOperation({ summary: 'Petugas: data diri & peran' })
  async petugasSaya(@PenggunaSaatIni() p: PenggunaPetugas) {
    return this.prisma.petugas.findUniqueOrThrow({
      where: { id: p.sub },
      select: { id: true, username: true, nama: true, peran: true, poli: true, unitPenunjang: true, terakhirMasuk: true },
    });
  }

  @Post('refresh')
  @Publik()
  @HttpCode(200)
  @ApiOperation({ summary: 'Tukar refresh token dengan token baru' })
  segarkan(@BodyZod(RefreshSkema) b: Refresh) {
    return this.auth.segarkan(b.refreshToken);
  }

  @Post('keluar')
  @Publik()
  @HttpCode(204)
  @ApiOperation({ summary: 'Keluar: cabut refresh token' })
  async keluar(@BodyZod(RefreshSkema) b: Refresh) {
    await this.auth.keluar(b.refreshToken);
  }
}
