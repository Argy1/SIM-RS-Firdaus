import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { GalatBisnis, dilarang } from '../common/galat';
import { type Akses, KUNCI_AKSES, KUNCI_PUBLIK, type Pengguna } from './dekorator';
import { TokenService } from './token.service';

/**
 * Guard global: semua endpoint wajib login kecuali yang diberi @Publik().
 * Bila endpoint diberi @HanyaPasien / @HanyaPetugas, tipe & peran ikut diperiksa.
 */
@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly token: TokenService,
  ) {}

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    const target = [ctx.getHandler(), ctx.getClass()];
    if (this.reflector.getAllAndOverride<boolean>(KUNCI_PUBLIK, target)) return true;

    // Kanal realtime (WebSocket) hanya menyiarkan sinyal "ada perubahan"; data dibaca lewat REST yang dijaga guard ini.
    if (ctx.getType() !== 'http') return true;
    const req = ctx.switchToHttp().getRequest();
    const header: string | undefined = req.headers.authorization;
    if (!header?.startsWith('Bearer ')) {
      throw new GalatBisnis('BELUM_MASUK', 'Silakan masuk terlebih dahulu.', 401);
    }
    let pengguna: Pengguna;
    try {
      pengguna = await this.token.verifikasiAccess(header.slice(7));
    } catch {
      throw new GalatBisnis('TOKEN_TIDAK_VALID', 'Sesi login tidak valid atau sudah berakhir.', 401);
    }
    req.pengguna = pengguna;

    const akses = this.reflector.getAllAndOverride<Akses | undefined>(KUNCI_AKSES, target);
    if (!akses) return true;
    if (akses.tipe !== pengguna.tipe) throw dilarang();
    if (
      akses.tipe === 'PETUGAS' &&
      pengguna.tipe === 'PETUGAS' &&
      akses.peran.length > 0 &&
      pengguna.peran !== 'SUPERADMIN' &&
      !akses.peran.includes(pengguna.peran)
    ) {
      throw dilarang('Peran Anda tidak memiliki akses ke fitur ini.');
    }
    return true;
  }
}
