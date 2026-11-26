import { ArgumentsHost, Catch, ExceptionFilter, HttpException, HttpStatus, Logger } from '@nestjs/common';
import type { Response } from 'express';
import { GalatBisnis } from './galat';

const KODE_HTTP: Record<number, string> = {
  400: 'PERMINTAAN_TIDAK_VALID',
  401: 'BELUM_MASUK',
  403: 'AKSES_DITOLAK',
  404: 'TIDAK_DITEMUKAN',
  409: 'KONFLIK',
  422: 'ATURAN_BISNIS',
  429: 'TERLALU_SERING',
};

/** Semua galat dikembalikan dengan bentuk yang sama: { statusCode, kode, pesan, detail? }. */
@Catch()
export class FilterGalat implements ExceptionFilter {
  private readonly log = new Logger('Galat');

  catch(galat: unknown, host: ArgumentsHost) {
    const res = host.switchToHttp().getResponse<Response>();

    if (galat instanceof GalatBisnis) {
      const body = galat.getResponse() as { kode: string; pesan: string; detail?: unknown };
      return res.status(galat.getStatus()).json({ statusCode: galat.getStatus(), ...body });
    }

    if (galat instanceof HttpException) {
      const status = galat.getStatus();
      const isi = galat.getResponse();
      const pesan =
        typeof isi === 'string'
          ? isi
          : Array.isArray((isi as { message?: unknown }).message)
            ? ((isi as { message: string[] }).message.join(', '))
            : String((isi as { message?: unknown }).message ?? galat.message);
      return res.status(status).json({ statusCode: status, kode: KODE_HTTP[status] ?? 'GALAT', pesan });
    }

    this.log.error(galat instanceof Error ? galat.stack : String(galat));
    return res.status(HttpStatus.INTERNAL_SERVER_ERROR).json({
      statusCode: 500,
      kode: 'GALAT_SERVER',
      pesan: 'Terjadi kesalahan pada server. Silakan coba lagi.',
    });
  }
}
