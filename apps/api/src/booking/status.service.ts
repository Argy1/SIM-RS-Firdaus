import { HttpStatus, Inject, Injectable, Logger } from '@nestjs/common';
import { bolehPindahStatus, LABEL_STATUS_BOOKING, TASK_ID_BPJS, TASK_ID_PER_STATUS, type StatusBooking } from '@firdaus/shared';
import type { Prisma } from '../generated/prisma/client';
import { GalatBisnis } from '../common/galat';
import { sekarang } from '../common/waktu';
import { ANTREAN_BPJS, type AntreanBpjsAdapter } from '../integrasi/kontrak';

type Tx = Prisma.TransactionClient;

const KOLOM_WAKTU: Partial<Record<StatusBooking, string>> = {
  CHECK_IN: 'checkInPada',
  DIPANGGIL: 'dipanggilPada',
  DILAYANI: 'mulaiLayanPada',
  SELESAI: 'selesaiPada',
  DIBATALKAN: 'dibatalkanPada',
};

export type Pelaku = { petugasId?: string | null; akunId?: string | null; catatan?: string | null };
export type PerubahanStatus = { bookingId: string; kodeBooking: string; ke: StatusBooking; taskId: number | null; waktu: Date };

/**
 * Satu-satunya pintu untuk mengubah status booking (state machine docs/03 §5).
 * Setiap perubahan tercatat di riwayat_status beserta task ID BPJS-nya.
 */
@Injectable()
export class StatusService {
  private readonly log = new Logger('StatusBooking');

  constructor(@Inject(ANTREAN_BPJS) private readonly antreanBpjs: AntreanBpjsAdapter) {}

  async ubahDalamTx(
    tx: Tx,
    booking: { id: string; kodeBooking: string; status: StatusBooking },
    ke: StatusBooking,
    pelaku: Pelaku,
    dataTambahan: Prisma.BookingUncheckedUpdateManyInput = {},
  ): Promise<PerubahanStatus> {
    const dari = booking.status;
    if (!bolehPindahStatus(dari, ke)) {
      throw new GalatBisnis(
        'STATUS_TIDAK_VALID',
        `Booking berstatus "${LABEL_STATUS_BOOKING[dari]}" tidak bisa diubah menjadi "${LABEL_STATUS_BOOKING[ke]}".`,
        HttpStatus.CONFLICT,
      );
    }
    const waktu = sekarang();
    const kolom = KOLOM_WAKTU[ke];
    // Syarat "status = dari" mencegah dua petugas mengubah booking yang sama bersamaan.
    const hasil = await tx.booking.updateMany({
      where: { id: booking.id, status: dari },
      data: { ...dataTambahan, status: ke, ...(kolom ? { [kolom]: waktu } : {}) },
    });
    if (hasil.count === 0) {
      throw new GalatBisnis('KONFLIK_STATUS', 'Status booking baru saja berubah. Muat ulang data.', HttpStatus.CONFLICT);
    }
    const taskId = TASK_ID_PER_STATUS[ke] ?? null;
    await tx.riwayatStatus.create({
      data: {
        bookingId: booking.id,
        dari,
        ke,
        taskIdBpjs: taskId,
        olehPetugasId: pelaku.petugasId ?? null,
        olehAkunId: pelaku.akunId ?? null,
        catatan: pelaku.catatan ?? null,
        waktu,
      },
    });
    return { bookingId: booking.id, kodeBooking: booking.kodeBooking, ke, taskId, waktu };
  }

  /** Kirim task ID ke Antrean BPJS setelah transaksi tersimpan. Gagal kirim tidak membatalkan perubahan status. */
  async kirimTaskBpjs(perubahan: PerubahanStatus, pakaiBpjs: boolean, keterangan = 'Dibatalkan') {
    if (!pakaiBpjs || perubahan.taskId === null) return;
    try {
      if (perubahan.taskId === TASK_ID_BPJS.BATAL) {
        await this.antreanBpjs.batal({ kodeBooking: perubahan.kodeBooking, keterangan });
      } else {
        await this.antreanBpjs.updateWaktu({ kodeBooking: perubahan.kodeBooking, taskId: perubahan.taskId, waktu: perubahan.waktu });
      }
    } catch (e) {
      this.log.warn(`Task ID ${perubahan.taskId} ${perubahan.kodeBooking} gagal dikirim: ${e instanceof Error ? e.message : e}`);
    }
  }
}
