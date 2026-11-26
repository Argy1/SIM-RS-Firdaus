import { AsyncLocalStorage } from 'node:async_hooks';
import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { sekarang } from '../common/waktu';

type Mode = 'SIMULASI' | 'ASLI';

/** Galat yang dihasilkan gangguan buatan (demo), bentuknya seperti jawaban server yang sedang turun. */
export class GangguanSimulasi extends Error {
  constructor(adapter: string) {
    super(`HTTP 503 · ${adapter} tidak tersedia (simulasi gangguan)`);
  }
}

/** Panggilan yang boleh dikirim ulang bila gagal: parameter aslinya disimpan apa adanya. */
export type OpsiUlang = { payload: unknown; kodeBooking?: string | null };

/** Jeda kirim ulang: 30 detik, 1 menit, lalu tiap 2 menit; lewat 1 jam → perlu tindakan. */
export const JEDA_ULANG_MS = (percobaan: number) => (percobaan <= 0 ? 30_000 : percobaan === 1 ? 60_000 : 120_000);
export const BATAS_ULANG_MS = 60 * 60_000;

/**
 * Mencatat setiap panggilan ke sistem luar ke tabel log_integrasi (bahan halaman Status Integrasi).
 * T6: menolak panggilan saat ada gangguan buatan, dan memasukkan panggilan gagal yang
 * boleh diulang ke antrean kirim_ulang.
 */
@Injectable()
export class PencatatIntegrasi {
  private readonly log = new Logger('Integrasi');
  /** Diisi saat panggilan berasal dari antrean kirim ulang (agar tidak diantrekan lagi). */
  private readonly konteksUlang = new AsyncLocalStorage<{ percobaanKe: number }>();

  constructor(private readonly prisma: PrismaService) {}

  dalamKirimUlang<T>(percobaanKe: number, kerja: () => Promise<T>): Promise<T> {
    return this.konteksUlang.run({ percobaanKe }, kerja);
  }

  async gangguanAktif(adapter: string) {
    return this.prisma.gangguanIntegrasi.findFirst({ where: { adapter, mulai: { lte: sekarang() }, sampai: { gt: sekarang() } }, orderBy: { sampai: 'desc' } });
  }

  async jalankan<T>(
    adapter: string,
    operasi: string,
    mode: Mode,
    request: unknown,
    kerja: () => Promise<T>,
    ulang?: OpsiUlang,
  ): Promise<T> {
    const mulai = Date.now();
    const konteks = this.konteksUlang.getStore();
    const percobaanKe = konteks ? konteks.percobaanKe : 1;
    try {
      if (await this.gangguanAktif(adapter)) {
        await new Promise((r) => setTimeout(r, 120));
        throw new GangguanSimulasi(adapter);
      }
      const hasil = await kerja();
      await this.simpan(adapter, operasi, mode, request, hasil ?? null, 'BERHASIL', null, Date.now() - mulai, percobaanKe, ulang?.kodeBooking);
      return hasil;
    } catch (e) {
      const pesan = e instanceof Error ? e.message : String(e);
      await this.simpan(adapter, operasi, mode, request, null, 'GAGAL', pesan, Date.now() - mulai, percobaanKe, ulang?.kodeBooking);
      if (ulang && !konteks) await this.antrekan(adapter, operasi, ulang, pesan);
      throw e;
    }
  }

  private async antrekan(adapter: string, operasi: string, ulang: OpsiUlang, galat: string) {
    try {
      await this.prisma.kirimUlang.create({
        data: {
          adapter,
          operasi,
          payload: JSON.parse(JSON.stringify(ulang.payload ?? null)),
          kodeBooking: ulang.kodeBooking ?? null,
          berikutnyaPada: new Date(sekarang().getTime() + JEDA_ULANG_MS(0)),
          dibuatPada: sekarang(),
          galatTerakhir: galat,
        },
      });
    } catch (e) {
      this.log.warn(`Gagal mengantrekan kirim ulang ${adapter} ${operasi}: ${e instanceof Error ? e.message : e}`);
    }
  }

  private async simpan(
    adapter: string,
    operasi: string,
    mode: Mode,
    request: unknown,
    response: unknown,
    status: 'BERHASIL' | 'GAGAL',
    pesanGalat: string | null,
    durasiMs: number,
    percobaanKe: number,
    kodeBooking?: string | null,
  ) {
    try {
      const booking = kodeBooking ? await this.prisma.booking.findUnique({ where: { kodeBooking }, select: { id: true } }) : null;
      await this.prisma.logIntegrasi.create({
        data: {
          adapter,
          operasi,
          mode,
          request: JSON.parse(JSON.stringify(request ?? null)),
          response: JSON.parse(JSON.stringify(response ?? null)),
          status,
          pesanGalat,
          durasiMs,
          percobaanKe,
          waktu: sekarang(),
          bookingId: booking?.id ?? null,
        },
      });
    } catch (e) {
      this.log.warn(`Gagal mencatat log integrasi: ${e instanceof Error ? e.message : e}`);
    }
  }
}

/** Jeda acak supaya simulasi terasa seperti memanggil server sungguhan. */
export function jedaSimulasi(): Promise<void> {
  const maks = Number(process.env.SIMULASI_JEDA_MS ?? 350);
  if (maks <= 0) return Promise.resolve();
  return new Promise((r) => setTimeout(r, 80 + Math.random() * maks));
}
