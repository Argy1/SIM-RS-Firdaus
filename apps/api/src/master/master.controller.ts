import { Controller, Get, NotFoundException, Param } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Publik } from '../auth/dekorator';
import { PrismaService } from '../prisma/prisma.service';

/** Data master untuk dibaca (sementara, untuk memeriksa hasil seed). Diperluas di tahap T1. */
@ApiTags('Master')
@Publik()
@Controller()
export class MasterController {
  constructor(private readonly prisma: PrismaService) {}

  @Get('poli')
  @ApiOperation({ summary: 'Daftar poli aktif beserta jumlah dokter' })
  async daftarPoli() {
    const poli = await this.prisma.poli.findMany({
      where: { aktif: true },
      orderBy: { urutan: 'asc' },
      include: { jadwal: { where: { aktif: true }, select: { dokterId: true } } },
    });
    return poli.map(({ jadwal, ...p }) => ({
      ...p,
      jumlahDokter: new Set(jadwal.map((j) => j.dokterId)).size,
    }));
  }

  @Get('poli/:kode/dokter')
  @ApiOperation({ summary: 'Dokter di suatu poli beserta jadwal mingguannya' })
  async dokterPoli(@Param('kode') kode: string) {
    const poli = await this.prisma.poli.findUnique({ where: { kode: kode.toUpperCase() } });
    if (!poli) throw new NotFoundException('Poli tidak ditemukan');
    const jadwal = await this.prisma.jadwalPraktik.findMany({
      where: { poliId: poli.id, aktif: true },
      include: { dokter: true },
      orderBy: [{ hari: 'asc' }, { jamMulai: 'asc' }],
    });
    type Item = { dokter: (typeof jadwal)[number]['dokter']; jadwal: Omit<(typeof jadwal)[number], 'dokter'>[] };
    const perDokter = new Map<string, Item>();
    for (const { dokter, ...j } of jadwal) {
      const item = perDokter.get(dokter.id) ?? { dokter, jadwal: [] };
      item.jadwal.push(j);
      perDokter.set(dokter.id, item);
    }
    return { poli, dokter: [...perDokter.values()] };
  }

  @Get('penunjang')
  @ApiOperation({ summary: 'Unit penunjang beserta layanannya' })
  penunjang() {
    return this.prisma.unitPenunjang.findMany({
      where: { aktif: true },
      orderBy: { urutan: 'asc' },
      include: { layanan: { where: { aktif: true }, orderBy: { nama: 'asc' } } },
    });
  }

  @Get('penjamin')
  @ApiOperation({ summary: 'Daftar penjamin: Umum, BPJS, dan rekanan asuransi' })
  penjamin() {
    return this.prisma.penjamin.findMany({ where: { aktif: true }, orderBy: { urutan: 'asc' } });
  }

  @Get('kamar')
  @ApiOperation({ summary: 'Ketersediaan tempat tidur rawat inap (informasi)' })
  async kamar() {
    const kelas = await this.prisma.kelasKamar.findMany({ orderBy: { urutan: 'asc' } });
    return kelas.map((k) => ({ ...k, tersedia: Math.max(0, k.totalBed - k.terisi) }));
  }

  @Get('mcu')
  @ApiOperation({ summary: 'Paket Medical Check Up' })
  mcu() {
    return this.prisma.paketMcu.findMany({
      where: { aktif: true },
      orderBy: { urutan: 'asc' },
      include: { item: { orderBy: { urutan: 'asc' } } },
    });
  }
}
