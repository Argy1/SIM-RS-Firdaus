import { Inject, Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { NOTIFIKASI, type NotifikasiAdapter } from '../integrasi/kontrak';
import { RealtimeGateway } from '../realtime/realtime.gateway';
import { sekarang } from '../common/waktu';

export type KodeTemplate =
  | 'OTP'
  | 'BOOKING_BERHASIL'
  | 'MENUNGGU_BAYAR'
  | 'PENGINGAT_H1'
  | 'PENGINGAT_H0'
  | 'GILIRAN_DEKAT'
  | 'DIPANGGIL'
  | 'DOKTER_CUTI'
  | 'BOOKING_BATAL'
  | 'HASIL_TERBIT'
  | 'PEMBAYARAN_BERHASIL'
  | 'BOOKING_PENUNJANG'
  | 'JADWAL_DIUBAH'
  | 'PERSIAPAN_PUASA'
  | 'BATAS_BAYAR'
  | 'BAYAR_KEDALUWARSA'
  | 'KONFIRMASI_HD';

type Kanal = 'WA' | 'PUSH';

export function isiTemplate(template: string, variabel: Record<string, string | number | null | undefined>) {
  return template
    .replace(/\{(\w+)\}/g, (_, nama: string) => String(variabel[nama] ?? ''))
    .replace(/[ \t]+\n/g, '\n')
    .trim();
}

/** Mengirim pesan WA & push berdasarkan template, dan mencatatnya di tabel notifikasi. */
@Injectable()
export class NotifikasiService {
  private readonly log = new Logger('Notifikasi');

  constructor(
    private readonly prisma: PrismaService,
    @Inject(NOTIFIKASI) private readonly adapter: NotifikasiAdapter,
    private readonly realtime: RealtimeGateway,
  ) {}

  /**
   * Kirim notifikasi. Tidak pernah melempar galat: kegagalan kirim tidak boleh
   * menggagalkan proses utama (mis. booking), cukup tercatat GAGAL.
   */
  async kirim(p: {
    kode: KodeTemplate;
    variabel: Record<string, string | number | null | undefined>;
    akunId?: string | null;
    noHp?: string | null;
    bookingId?: string | null;
    kanal?: Kanal[];
  }): Promise<void> {
    try {
      const kanal = p.kanal ?? ['WA', 'PUSH'];
      const akun = p.akunId ? await this.prisma.akun.findUnique({ where: { id: p.akunId } }) : null;
      const noHp = p.noHp ?? akun?.noHp ?? null;
      const template = await this.prisma.templateNotifikasi.findMany({
        where: { kode: p.kode, kanal: { in: kanal }, aktif: true },
      });

      for (const t of template) {
        const isi = isiTemplate(t.isi, p.variabel);
        const judul = isiTemplate(t.judul, p.variabel);
        if (t.kanal === 'WA' && !noHp) continue;
        if (t.kanal === 'PUSH' && !akun) continue;

        const n = await this.prisma.notifikasi.create({
          data: {
            akunId: akun?.id ?? null,
            bookingId: p.bookingId ?? null,
            kanal: t.kanal,
            tujuan: t.kanal === 'WA' ? noHp! : (akun!.pushToken ?? 'aplikasi'),
            templateKode: p.kode,
            judul,
            isi,
            dibuatPada: sekarang(),
          },
        });
        try {
          if (t.kanal === 'WA') await this.adapter.kirimWa({ tujuan: noHp!, isi });
          else await this.adapter.kirimPush({ pushToken: akun!.pushToken, judul, isi });
          await this.prisma.notifikasi.update({ where: { id: n.id }, data: { status: 'TERKIRIM', dikirimPada: sekarang() } });
          // Aplikasi Android yang sedang berjalan menerima push lewat ruang akun:ID dan
          // menampilkannya sebagai notifikasi Android di saluran yang sesuai (T5).
          if (t.kanal === 'PUSH' && akun) {
            const booking = p.bookingId
              ? await this.prisma.booking.findUnique({ where: { id: p.bookingId }, select: { kodeBooking: true, hasil: { select: { id: true }, take: 1 } } })
              : null;
            this.realtime.siarkan([`akun:${akun.id}`], 'notifikasi', {
              id: n.id,
              judul,
              isi,
              templateKode: p.kode,
              kodeBooking: booking?.kodeBooking ?? null,
              hasilId: booking?.hasil[0]?.id ?? null,
            });
          }
        } catch (e) {
          await this.prisma.notifikasi.update({ where: { id: n.id }, data: { status: 'GAGAL' } });
          this.log.warn(`Gagal kirim ${t.kanal} ${p.kode}: ${e instanceof Error ? e.message : e}`);
        }
      }
    } catch (e) {
      this.log.error(`Notifikasi ${p.kode} gagal diproses: ${e instanceof Error ? e.message : e}`);
    }
  }
}
