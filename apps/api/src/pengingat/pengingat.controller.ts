import { Controller, Get, HttpCode, Param, ParseUUIDPipe, Post, Put } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { z } from 'zod';
import { HanyaPetugas } from '../auth/dekorator';
import { BodyZod, QueryZod } from '../common/zod';
import { GalatBisnis, tidakDitemukan } from '../common/galat';
import { hariIniRs, sekarang, tambahHari, waktuRs } from '../common/waktu';
import { PrismaService } from '../prisma/prisma.service';
import { KODE_HALAMAN_PENGINGAT, LABEL_PENGINGAT, PengingatService } from './pengingat.service';

/** Jendela tab "Akan dikirim": sampai 36 jam ke depan (malam ini + besok). */
const JENDELA_MS = 36 * 3_600_000;

const SkemaKirim = z.object({ kunci: z.array(z.string()).max(500).optional() });
const SkemaTemplate = z.object({ judul: z.string().trim().min(3).max(80), isi: z.string().trim().min(10).max(1000), aktif: z.boolean() });

@ApiTags('Pengingat')
@ApiBearerAuth()
@Controller('pengingat')
export class PengingatController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly pengingat: PengingatService,
  ) {}

  @Get()
  @HanyaPetugas('ADMISI', 'MANAJEMEN', 'IT')
  @ApiOperation({ summary: 'Pesan terjadwal: akan dikirim (36 jam ke depan), terkirim hari ini, gagal 7 hari' })
  async daftar(@QueryZod(z.object({ tab: z.enum(['akan', 'terkirim', 'gagal']).default('akan') })) q: { tab: 'akan' | 'terkirim' | 'gagal' }) {
    const kini = sekarang();
    const awalHari = waktuRs(hariIniRs(kini), '00:00');
    const tujuhHari = new Date(kini.getTime() - 7 * 86_400_000);
    const [akan, terkirimHariIni, gagal] = await Promise.all([
      this.pengingat.rencana(kini, new Date(kini.getTime() + JENDELA_MS)),
      this.prisma.notifikasi.findMany({
        where: { templateKode: { in: KODE_HALAMAN_PENGINGAT }, status: { in: ['TERKIRIM', 'DIBACA'] }, dibuatPada: { gte: awalHari } },
        include: { booking: { include: { pasien: true } } },
        orderBy: { dibuatPada: 'desc' },
      }),
      this.prisma.notifikasi.findMany({
        where: { templateKode: { in: KODE_HALAMAN_PENGINGAT }, status: 'GAGAL', dibuatPada: { gte: tujuhHari } },
        include: { booking: { include: { pasien: true } } },
        orderBy: { dibuatPada: 'desc' },
      }),
    ]);

    // Satu baris per booking + jenis; kanal WA & push digabung.
    const gabung = (daftar: typeof terkirimHariIni) => {
      const peta = new Map<string, { kunci: string; kode: string; label: string; waktu: Date; nama: string; kodeBooking: string | null; isi: string; kanal: string[]; dibaca: boolean; status: string }>();
      for (const n of daftar) {
        const kunci = `${n.bookingId ?? n.id}:${n.templateKode}`;
        const ada = peta.get(kunci);
        if (ada) {
          if (!ada.kanal.includes(n.kanal)) ada.kanal.push(n.kanal);
          ada.dibaca ||= n.status === 'DIBACA';
          continue;
        }
        peta.set(kunci, {
          kunci,
          kode: n.templateKode!,
          label: LABEL_PENGINGAT[n.templateKode!] ?? n.templateKode!,
          waktu: n.dikirimPada ?? n.dibuatPada,
          nama: n.booking?.pasien.nama ?? n.tujuan,
          kodeBooking: n.booking?.kodeBooking ?? null,
          isi: n.isi,
          kanal: [n.kanal],
          dibaca: n.status === 'DIBACA',
          status: n.status,
        });
      }
      return [...peta.values()];
    };
    const barisTerkirim = gabung(terkirimHariIni);
    const barisGagal = gabung(gagal);
    const jumlah = { akan: akan.length, terkirim: barisTerkirim.length, gagal: barisGagal.length };
    const kirimSekarangTersedia = Boolean(process.env.JAM_DEMO);

    if (q.tab === 'akan') {
      return {
        jumlah,
        kirimSekarangTersedia,
        sekarang: kini,
        kirimSekarangJumlah: akan.filter((r) => r.jadwal < waktuRs(tambahHari(hariIniRs(kini), 1), '00:00')).length,
        item: akan.map(({ variabel: _v, akunId: _a, noHp: _h, ...r }) => r),
      };
    }
    return { jumlah, kirimSekarangTersedia, sekarang: kini, item: q.tab === 'terkirim' ? barisTerkirim : barisGagal };
  }

  @Post('kirim-sekarang')
  @HttpCode(200)
  @HanyaPetugas('ADMISI', 'MANAJEMEN', 'IT')
  @ApiOperation({ summary: 'Mode demo: kirim sekarang pesan yang dijadwalkan sampai akhir hari ini, tanpa menunggu jamnya' })
  async kirimSekarang(@BodyZod(SkemaKirim) b: z.infer<typeof SkemaKirim>) {
    if (!process.env.JAM_DEMO) {
      throw new GalatBisnis('BUKAN_MODE_DEMO', 'Kirim sekarang hanya tersedia saat server berjalan dengan jam demo.', 403);
    }
    const kini = sekarang();
    // Hanya jadwal hari ini (tanggal demo): pesan "hari ini" untuk kunjungan besok tidak boleh terkirim lebih awal.
    const akhirHari = waktuRs(tambahHari(hariIniRs(kini), 1), '00:00');
    const akan = await this.pengingat.rencana(kini, akhirHari);
    const pilih = b.kunci?.length ? akan.filter((r) => b.kunci!.includes(r.kunci)) : akan;
    for (const r of pilih) await this.pengingat.kirim(r);
    return { terkirim: pilih.length };
  }

  @Get('template')
  @HanyaPetugas()
  @ApiOperation({ summary: 'Semua template pesan (WA & push)' })
  async template() {
    const t = await this.prisma.templateNotifikasi.findMany({ orderBy: [{ kode: 'asc' }, { kanal: 'asc' }] });
    return t.map((x) => ({ ...x, label: LABEL_PENGINGAT[x.kode] ?? null, terjadwal: (KODE_HALAMAN_PENGINGAT as string[]).includes(x.kode) }));
  }

  @Put('template/:id')
  @HanyaPetugas('MANAJEMEN', 'IT')
  @ApiOperation({ summary: 'Ubah judul, isi, atau status aktif satu template' })
  async ubahTemplate(@Param('id', ParseUUIDPipe) id: string, @BodyZod(SkemaTemplate) b: z.infer<typeof SkemaTemplate>) {
    const ada = await this.prisma.templateNotifikasi.findUnique({ where: { id } });
    if (!ada) throw tidakDitemukan('Template');
    return this.prisma.templateNotifikasi.update({ where: { id }, data: b });
  }
}
