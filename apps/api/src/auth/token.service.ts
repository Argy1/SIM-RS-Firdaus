import { createHash, randomBytes } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from '../prisma/prisma.service';
import type { Pengguna } from './dekorator';
import { GalatBisnis } from '../common/galat';

const MASA_ACCESS = '60m';
const MASA_REFRESH_HARI = 30;

export const hashToken = (token: string) => createHash('sha256').update(token).digest('hex');

@Injectable()
export class TokenService {
  constructor(
    private readonly jwt: JwtService,
    private readonly prisma: PrismaService,
  ) {}

  /** Buat access token (JWT) + refresh token (acak, disimpan hash-nya). */
  async terbitkan(pengguna: Pengguna, perangkat?: string) {
    const accessToken = await this.jwt.signAsync(pengguna, {
      secret: process.env.JWT_ACCESS_SECRET,
      expiresIn: MASA_ACCESS,
    });
    const refreshToken = randomBytes(48).toString('base64url');
    await this.prisma.sesiLogin.create({
      data: {
        akunId: pengguna.tipe === 'AKUN' ? pengguna.sub : null,
        petugasId: pengguna.tipe === 'PETUGAS' ? pengguna.sub : null,
        tokenHash: hashToken(refreshToken),
        perangkat,
        kedaluwarsa: new Date(Date.now() + MASA_REFRESH_HARI * 86_400_000),
      },
    });
    return { accessToken, refreshToken, kedaluwarsaDetik: 3600 };
  }

  async verifikasiAccess(token: string): Promise<Pengguna> {
    const { iat: _iat, exp: _exp, ...isi } = await this.jwt.verifyAsync(token, {
      secret: process.env.JWT_ACCESS_SECRET,
    });
    return isi as Pengguna;
  }

  /** Tukar refresh token lama dengan pasangan token baru (rotasi). */
  async segarkan(refreshToken: string, bangunPengguna: (s: { akunId: string | null; petugasId: string | null }) => Promise<Pengguna>) {
    const sesi = await this.prisma.sesiLogin.findUnique({ where: { tokenHash: hashToken(refreshToken) } });
    if (!sesi || sesi.dicabutPada || sesi.kedaluwarsa < new Date()) {
      throw new GalatBisnis('SESI_BERAKHIR', 'Sesi login sudah berakhir. Silakan masuk kembali.', 401);
    }
    await this.prisma.sesiLogin.update({ where: { id: sesi.id }, data: { dicabutPada: new Date() } });
    return this.terbitkan(await bangunPengguna(sesi), sesi.perangkat ?? undefined);
  }

  async cabut(refreshToken: string) {
    await this.prisma.sesiLogin.updateMany({
      where: { tokenHash: hashToken(refreshToken), dicabutPada: null },
      data: { dicabutPada: new Date() },
    });
  }
}
