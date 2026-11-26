import { HttpException, HttpStatus } from '@nestjs/common';

/**
 * Galat aturan bisnis dengan kode yang bisa dibaca aplikasi (mis. "KUOTA_PENUH")
 * dan pesan berbahasa Indonesia yang langsung bisa ditampilkan ke pengguna.
 */
export class GalatBisnis extends HttpException {
  constructor(
    public readonly kode: string,
    pesan: string,
    status: HttpStatus = HttpStatus.UNPROCESSABLE_ENTITY,
    public readonly detail?: Record<string, unknown>,
  ) {
    super({ kode, pesan, detail }, status);
  }
}

export const tidakDitemukan = (apa: string) =>
  new GalatBisnis('TIDAK_DITEMUKAN', `${apa} tidak ditemukan.`, HttpStatus.NOT_FOUND);

export const dilarang = (pesan = 'Anda tidak memiliki akses ke data ini.') =>
  new GalatBisnis('AKSES_DITOLAK', pesan, HttpStatus.FORBIDDEN);
