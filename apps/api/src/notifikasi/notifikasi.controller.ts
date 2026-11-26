import { Controller, Get, HttpCode, Param, ParseUUIDPipe, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { z } from 'zod';
import { normalisasiNoHp } from '@firdaus/shared';
import { HanyaPasien, HanyaPetugas, PenggunaSaatIni, type PenggunaAkun } from '../auth/dekorator';
import { PrismaService } from '../prisma/prisma.service';
import { QueryZod } from '../common/zod';
import { tidakDitemukan } from '../common/galat';
import { sekarang } from '../common/waktu';

@ApiTags('Notifikasi')
@ApiBearerAuth()
@Controller()
export class NotifikasiController {
  constructor(private readonly prisma: PrismaService) {}

  @Get('notifikasi')
  @HanyaPasien()
  @ApiOperation({ summary: 'Kotak masuk notifikasi akun (50 terbaru)' })
  async daftar(@PenggunaSaatIni() p: PenggunaAkun) {
    const [item, belumDibaca] = await Promise.all([
      this.prisma.notifikasi.findMany({
        where: { akunId: p.sub, kanal: 'PUSH' },
        orderBy: { dibuatPada: 'desc' },
        take: 50,
        select: { id: true, judul: true, isi: true, templateKode: true, bookingId: true, dibacaPada: true, dibuatPada: true },
      }),
      this.prisma.notifikasi.count({ where: { akunId: p.sub, kanal: 'PUSH', dibacaPada: null } }),
    ]);
    return { belumDibaca, item };
  }

  @Post('notifikasi/:id/baca')
  @HttpCode(204)
  @HanyaPasien()
  @ApiOperation({ summary: 'Tandai satu notifikasi sudah dibaca' })
  async baca(@PenggunaSaatIni() p: PenggunaAkun, @Param('id', ParseUUIDPipe) id: string) {
    const hasil = await this.prisma.notifikasi.updateMany({
      where: { id, akunId: p.sub, dibacaPada: null },
      data: { dibacaPada: sekarang(), status: 'DIBACA' },
    });
    if (hasil.count === 0 && !(await this.prisma.notifikasi.findFirst({ where: { id, akunId: p.sub } }))) {
      throw tidakDitemukan('Notifikasi');
    }
  }

  @Post('notifikasi/baca-semua')
  @HttpCode(204)
  @HanyaPasien()
  @ApiOperation({ summary: 'Tandai semua notifikasi sudah dibaca' })
  async bacaSemua(@PenggunaSaatIni() p: PenggunaAkun) {
    await this.prisma.notifikasi.updateMany({
      where: { akunId: p.sub, kanal: 'PUSH', dibacaPada: null },
      data: { dibacaPada: sekarang(), status: 'DIBACA' },
    });
  }

  @Get('simulasi/wa')
  @HanyaPetugas()
  @ApiOperation({ summary: 'Kotak Masuk WA Simulasi: pesan WhatsApp yang "terkirim" (khusus demo), dengan jejak push aplikasinya' })
  async kotakMasukWa(@QueryZod(z.object({ noHp: z.string().optional() })) q: { noHp?: string }) {
    const wa = await this.prisma.notifikasi.findMany({
      where: { kanal: 'WA', ...(q.noHp ? { tujuan: normalisasiNoHp(q.noHp) } : {}) },
      orderBy: { dibuatPada: 'desc' },
      take: 300,
      include: { booking: { select: { kodeBooking: true, pasien: { select: { nama: true } } } }, akun: { select: { id: true } } },
    });
    // Pesan push dengan template & booking yang sama = jejak push aplikasi untuk pesan WA itu.
    const push = await this.prisma.notifikasi.findMany({
      where: { kanal: 'PUSH', bookingId: { in: wa.map((w) => w.bookingId).filter((x): x is string => Boolean(x)) } },
      select: { bookingId: true, templateKode: true, status: true, dibuatPada: true, dikirimPada: true, dibacaPada: true },
    });
    const peta = new Map(push.map((p) => [`${p.bookingId}:${p.templateKode}`, p]));
    // Nama penerima: dari booking, atau dari pasien yang tertaut ke nomor itu.
    const tanpaNama = [...new Set(wa.filter((w) => !w.booking).map((w) => w.tujuan))];
    const akun = tanpaNama.length
      ? await this.prisma.akun.findMany({ where: { noHp: { in: tanpaNama } }, select: { noHp: true, pasien: { select: { pasien: { select: { nama: true } } }, take: 1 } } })
      : [];
    const namaNomor = new Map(akun.map((a) => [a.noHp, a.pasien[0]?.pasien.nama ?? null]));
    return wa.map((w) => {
      const p = w.bookingId ? peta.get(`${w.bookingId}:${w.templateKode}`) : undefined;
      return {
        id: w.id,
        tujuan: w.tujuan,
        nama: w.booking?.pasien.nama ?? namaNomor.get(w.tujuan) ?? null,
        templateKode: w.templateKode,
        judul: w.judul,
        isi: w.isi,
        status: w.status,
        kodeBooking: w.booking?.kodeBooking ?? null,
        dibuatPada: w.dibuatPada,
        dikirimPada: w.dikirimPada,
        push: p ? { status: p.status, dibuatPada: p.dibuatPada, dikirimPada: p.dikirimPada, dibacaPada: p.dibacaPada } : null,
      };
    });
  }
}
