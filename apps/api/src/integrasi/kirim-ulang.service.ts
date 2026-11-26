import { Inject, Injectable } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { PrismaService } from '../prisma/prisma.service';
import { ANTREAN_BPJS, type AntreanBpjsAdapter, SATUSEHAT, type SatusehatAdapter } from './kontrak';
import { BATAS_ULANG_MS, JEDA_ULANG_MS, PencatatIntegrasi } from './pencatat.service';
import { PencatatTugas } from './tugas.service';
import { sekarang } from '../common/waktu';

/** Teks ISO di payload → Date, untuk kolom yang memang bertipe tanggal. */
const keTanggal = <T extends Record<string, unknown>>(p: T, kolom: string[]) => {
  const salin: Record<string, unknown> = { ...p };
  for (const k of kolom) if (typeof salin[k] === 'string' || typeof salin[k] === 'number') salin[k] = new Date(salin[k] as string);
  return salin as T;
};

/**
 * Mengirim ulang panggilan integrasi yang gagal. Task ID dikirim dengan waktu kejadian
 * aslinya (tersimpan di payload), bukan waktu kirim ulang, sesuai aturan Antrean BPJS.
 */
@Injectable()
export class KirimUlangService {
  private berjalan = false;
  private readonly penangan: Record<string, (p: Record<string, unknown>) => Promise<unknown>>;

  constructor(
    private readonly prisma: PrismaService,
    private readonly catat: PencatatIntegrasi,
    private readonly tugas: PencatatTugas,
    @Inject(ANTREAN_BPJS) antreanBpjs: AntreanBpjsAdapter,
    @Inject(SATUSEHAT) satusehat: SatusehatAdapter,
  ) {
    this.penangan = {
      'ANTREAN_BPJS:antrean/add': (p) => antreanBpjs.tambahAntrean(keTanggal(p, ['tanggal', 'estimasiDilayani']) as never),
      'ANTREAN_BPJS:antrean/updatewaktu': (p) => antreanBpjs.updateWaktu(keTanggal(p, ['waktu']) as never),
      'ANTREAN_BPJS:antrean/batal': (p) => antreanBpjs.batal(p as never),
      'SATUSEHAT:Encounter': (p) => satusehat.kirimKunjungan(keTanggal(p, ['mulai', 'selesai']) as never),
    };
  }

  @Cron('*/30 * * * * *')
  async jadwalkan() {
    await this.tugas.jalankan('kirim-ulang', async () => {
      const r = await this.jalankanJatuhTempo();
      const ada = r.terkirim + r.gagal + r.perluTindakan > 0;
      return [ada ? `${r.terkirim} terkirim, ${r.gagal} masih gagal, ${r.perluTindakan} perlu tindakan` : 'kosong', ada];
    });
  }

  async jalankanJatuhTempo(paksaId?: string) {
    const hasil = { terkirim: 0, gagal: 0, perluTindakan: 0 };
    if (this.berjalan && !paksaId) return hasil;
    this.berjalan = true;
    try {
      const antre = await this.prisma.kirimUlang.findMany({
        where: paksaId ? { id: paksaId } : { status: 'ANTRE', berikutnyaPada: { lte: sekarang() } },
        orderBy: { dibuatPada: 'asc' },
        take: 100,
      });
      for (const item of antre) {
        const kerja = this.penangan[`${item.adapter}:${item.operasi}`];
        const percobaan = item.percobaan + 1;
        if (!kerja) {
          await this.prisma.kirimUlang.update({ where: { id: item.id }, data: { status: 'PERLU_TINDAKAN', galatTerakhir: 'Operasi tidak dikenal' } });
          hasil.perluTindakan++;
          continue;
        }
        try {
          await this.catat.dalamKirimUlang(percobaan + 1, () => kerja(item.payload as Record<string, unknown>));
          await this.prisma.kirimUlang.update({ where: { id: item.id }, data: { status: 'TERKIRIM', percobaan, selesaiPada: sekarang() } });
          hasil.terkirim++;
        } catch (e) {
          const galat = e instanceof Error ? e.message : String(e);
          const lewat = sekarang().getTime() - item.dibuatPada.getTime() >= BATAS_ULANG_MS && !paksaId;
          await this.prisma.kirimUlang.update({
            where: { id: item.id },
            data: {
              percobaan,
              galatTerakhir: galat,
              status: lewat ? 'PERLU_TINDAKAN' : 'ANTRE',
              berikutnyaPada: new Date(sekarang().getTime() + JEDA_ULANG_MS(percobaan)),
            },
          });
          if (lewat) hasil.perluTindakan++;
          else hasil.gagal++;
        }
      }
      return hasil;
    } finally {
      this.berjalan = false;
    }
  }
}
