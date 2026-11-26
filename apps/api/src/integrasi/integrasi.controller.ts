import { Controller, Delete, Get, Param, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { z } from 'zod';
import { HanyaPetugas, PenggunaSaatIni, type PenggunaPetugas } from '../auth/dekorator';
import { GalatBisnis } from '../common/galat';
import { BodyZod, QueryZod } from '../common/zod';
import { PrismaService } from '../prisma/prisma.service';
import { DAFTAR_ADAPTER, modeAdapter } from '../config/integrasi';
import { jedaSimulasi, PencatatIntegrasi } from './pencatat.service';
import { KirimUlangService } from './kirim-ulang.service';
import { PencatatTugas } from './tugas.service';
import { sekarang } from '../common/waktu';

const ID_ADAPTER: Record<string, string> = {
  SIMRS_ADAPTER: 'SIMRS',
  VCLAIM_ADAPTER: 'VCLAIM',
  ANTREAN_BPJS_ADAPTER: 'ANTREAN_BPJS',
  SATUSEHAT_ADAPTER: 'SATUSEHAT',
  PAYMENT_ADAPTER: 'PAYMENT',
  NOTIFIKASI_ADAPTER: 'NOTIFIKASI',
};
const ADAPTER_SAH = Object.values(ID_ADAPTER) as [string, ...string[]];

const SkemaGangguan = z.object({ adapter: z.enum(ADAPTER_SAH), menit: z.union([z.literal(2), z.literal(5), z.literal(10)]) });
const SkemaLog = z.object({ adapter: z.enum(ADAPTER_SAH).optional(), take: z.coerce.number().int().min(1).max(200).default(50) });

@ApiTags('Integrasi')
@ApiBearerAuth()
@Controller('integrasi')
export class IntegrasiController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly catat: PencatatIntegrasi,
    private readonly kirimUlang: KirimUlangService,
    private readonly tugas: PencatatTugas,
  ) {}

  @Get('status')
  @HanyaPetugas('IT', 'MANAJEMEN')
  @ApiOperation({ summary: 'Status tiap adapter: mode, panggilan 24 jam, gangguan, antrean kirim ulang, tiga panggilan terakhir' })
  async status() {
    const sejak = new Date(sekarang().getTime() - 86_400_000);
    const setengahJam = new Date(sekarang().getTime() - 30 * 60_000);
    return Promise.all(
      DAFTAR_ADAPTER.map(async (a) => {
        const id = ID_ADAPTER[a.kunci];
        const [berhasil, gagal, tiga, galatTerakhir, rata, gangguan, antre, perluTindakan, gangguanTerakhir] = await Promise.all([
          this.prisma.logIntegrasi.count({ where: { adapter: id, status: 'BERHASIL', waktu: { gte: sejak } } }),
          this.prisma.logIntegrasi.count({ where: { adapter: id, status: 'GAGAL', waktu: { gte: sejak } } }),
          this.prisma.logIntegrasi.findMany({ where: { adapter: id }, orderBy: { waktu: 'desc' }, take: 3, select: { status: true, waktu: true } }),
          this.prisma.logIntegrasi.findFirst({ where: { adapter: id, status: 'GAGAL' }, orderBy: { waktu: 'desc' } }),
          this.prisma.logIntegrasi.aggregate({ where: { adapter: id, waktu: { gte: sejak } }, _avg: { durasiMs: true } }),
          this.catat.gangguanAktif(id),
          this.prisma.kirimUlang.count({ where: { adapter: id, status: 'ANTRE' } }),
          this.prisma.kirimUlang.count({ where: { adapter: id, status: 'PERLU_TINDAKAN' } }),
          this.prisma.gangguanIntegrasi.findFirst({ where: { adapter: id }, orderBy: { mulai: 'desc' } }),
        ]);
        const terakhir = tiga[0] ?? null;
        const keadaan =
          gangguan || antre > 0 || perluTindakan > 0
            ? 'GANGGUAN'
            : galatTerakhir && galatTerakhir.waktu >= setengahJam && terakhir?.status === 'BERHASIL'
              ? 'PULIH'
              : 'NORMAL';
        return {
          id,
          nama: a.nama,
          keterangan: a.keterangan,
          mode: modeAdapter(a.kunci),
          keadaan,
          panggilan24Jam: { berhasil, gagal },
          rataDurasiMs: Math.round(rata._avg.durasiMs ?? 0),
          panggilanTerakhir: terakhir?.waktu ?? null,
          tigaTerakhir: tiga.map((t) => t.status).reverse(),
          galatTerakhir: galatTerakhir ? { waktu: galatTerakhir.waktu, pesan: galatTerakhir.pesanGalat } : null,
          gangguanSampai: gangguan?.sampai ?? null,
          gangguanTerakhir: gangguanTerakhir ? { mulai: gangguanTerakhir.mulai, sampai: gangguanTerakhir.sampai } : null,
          antreKirimUlang: antre,
          perluTindakan,
        };
      }),
    );
  }

  @Get('log')
  @HanyaPetugas('IT', 'MANAJEMEN')
  @ApiOperation({ summary: 'Log integrasi terbaru, bisa disaring per adapter' })
  log(@QueryZod(SkemaLog) q: z.infer<typeof SkemaLog>) {
    return this.prisma.logIntegrasi.findMany({ where: q.adapter ? { adapter: q.adapter } : {}, orderBy: { waktu: 'desc' }, take: q.take });
  }

  @Post('gangguan')
  @HanyaPetugas('IT')
  @ApiOperation({ summary: 'Simulasikan gangguan: panggilan ke adapter gagal (HTTP 503) selama 2, 5, atau 10 menit' })
  async mulaiGangguan(@BodyZod(SkemaGangguan) b: z.infer<typeof SkemaGangguan>, @PenggunaSaatIni() p: PenggunaPetugas) {
    if (modeAdapter(Object.keys(ID_ADAPTER).find((k) => ID_ADAPTER[k] === b.adapter)!) === 'asli') {
      throw new GalatBisnis('MODE_ASLI', 'Gangguan buatan hanya untuk adapter mode simulasi.');
    }
    await this.prisma.gangguanIntegrasi.updateMany({ where: { adapter: b.adapter, sampai: { gt: sekarang() } }, data: { sampai: sekarang() } });
    return this.prisma.gangguanIntegrasi.create({
      data: { adapter: b.adapter, mulai: sekarang(), sampai: new Date(sekarang().getTime() + b.menit * 60_000), olehPetugasId: p.sub },
    });
  }

  @Delete('gangguan/:adapter')
  @HanyaPetugas('IT')
  @ApiOperation({ summary: 'Hentikan gangguan buatan sekarang' })
  async hentikanGangguan(@Param('adapter') adapter: string) {
    const r = await this.prisma.gangguanIntegrasi.updateMany({ where: { adapter, sampai: { gt: sekarang() } }, data: { sampai: sekarang() } });
    return { dihentikan: r.count };
  }

  @Post(':adapter/uji')
  @HanyaPetugas('IT', 'MANAJEMEN')
  @ApiOperation({ summary: 'Uji koneksi ke satu adapter' })
  async uji(@Param('adapter') adapter: string, @PenggunaSaatIni() p: PenggunaPetugas) {
    const kunci = Object.keys(ID_ADAPTER).find((k) => ID_ADAPTER[k] === adapter);
    if (!kunci) throw new GalatBisnis('ADAPTER_TIDAK_DIKENAL', 'Sistem tidak dikenal.', 404);
    const mode = modeAdapter(kunci);
    const mulai = Date.now();
    try {
      if (mode === 'asli') throw new Error('Kredensial integrasi asli belum diisi di konfigurasi server.');
      await this.catat.jalankan(adapter, 'uji koneksi', 'SIMULASI', { oleh: p.username }, async () => {
        await jedaSimulasi();
        return { status: 'OK' };
      });
      return { berhasil: true, durasiMs: Date.now() - mulai, mode, waktu: sekarang(), oleh: p.username, pesan: 'Tersambung' };
    } catch (e) {
      return { berhasil: false, durasiMs: Date.now() - mulai, mode, waktu: sekarang(), oleh: p.username, pesan: e instanceof Error ? e.message : String(e) };
    }
  }

  @Get('tugas')
  @HanyaPetugas('IT', 'MANAJEMEN')
  @ApiOperation({ summary: 'Tugas terjadwal: jadwal, jalan terakhir, dan hasilnya' })
  daftarTugas() {
    return this.tugas.daftar();
  }

  @Get('kirim-ulang')
  @HanyaPetugas('IT', 'MANAJEMEN')
  @ApiOperation({ summary: 'Antrean kirim ulang yang belum terkirim' })
  antreKirimUlang() {
    return this.prisma.kirimUlang.findMany({ where: { status: { in: ['ANTRE', 'PERLU_TINDAKAN'] } }, orderBy: { dibuatPada: 'desc' }, take: 100 });
  }

  @Post('kirim-ulang/:id')
  @HanyaPetugas('IT')
  @ApiOperation({ summary: 'Kirim ulang satu panggilan sekarang (tombol di daftar "perlu tindakan")' })
  async kirimUlangSekarang(@Param('id') id: string) {
    const ada = await this.prisma.kirimUlang.findUnique({ where: { id } });
    if (!ada || ada.status === 'TERKIRIM') throw new GalatBisnis('TIDAK_ADA', 'Panggilan tidak ada di antrean kirim ulang.', 404);
    await this.prisma.kirimUlang.update({ where: { id }, data: { status: 'ANTRE' } });
    return this.kirimUlang.jalankanJatuhTempo(id);
  }
}
