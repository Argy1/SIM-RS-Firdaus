import { createParamDecorator, ExecutionContext, SetMetadata } from '@nestjs/common';
import type { PeranPetugas } from '../generated/prisma/client';

export type PenggunaAkun = { tipe: 'AKUN'; sub: string; noHp: string };
export type PenggunaPetugas = {
  tipe: 'PETUGAS';
  sub: string;
  username: string;
  peran: PeranPetugas;
  poliId: string | null;
  unitId: string | null;
};
export type Pengguna = PenggunaAkun | PenggunaPetugas;

export const KUNCI_PUBLIK = 'publik';
export const KUNCI_AKSES = 'akses';

export type Akses = { tipe: 'AKUN' } | { tipe: 'PETUGAS'; peran: PeranPetugas[] };

/** Endpoint boleh diakses tanpa login. */
export const Publik = () => SetMetadata(KUNCI_PUBLIK, true);

/** Hanya untuk akun pasien (login OTP). */
export const HanyaPasien = () => SetMetadata(KUNCI_AKSES, { tipe: 'AKUN' } satisfies Akses);

/** Hanya untuk petugas; kosongkan peran = semua petugas. SUPERADMIN selalu boleh. */
export const HanyaPetugas = (...peran: PeranPetugas[]) =>
  SetMetadata(KUNCI_AKSES, { tipe: 'PETUGAS', peran } satisfies Akses);

/** Data pengguna dari token. */
export const PenggunaSaatIni = createParamDecorator(
  (_: unknown, ctx: ExecutionContext) => ctx.switchToHttp().getRequest().pengguna as Pengguna,
);
