import type {} from 'multer';
import { Controller, Get, Headers, HttpCode, Param, ParseUUIDPipe, Post, Query, Res, UploadedFile, UseInterceptors } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBearerAuth, ApiConsumes, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import { z } from 'zod';
import {
  BayarSkema,
  BuatBookingPenunjangSkema,
  KembalikanHasilSkema,
  PilihSlotSkema,
  UnggahHasilSkema,
  ValidasiHasilSkema,
  type Bayar,
  type BuatBookingPenunjang,
  type KembalikanHasil,
  type PilihSlot,
  type UnggahHasil,
  type ValidasiHasil,
} from '@firdaus/shared';
import { HanyaPasien, HanyaPetugas, PenggunaSaatIni, Publik, type PenggunaAkun, type PenggunaPetugas } from '../auth/dekorator';
import { BodyZod, QueryZod } from '../common/zod';
import { GalatBisnis, tidakDitemukan } from '../common/galat';
import { PrismaService } from '../prisma/prisma.service';
import { bacaBerkas, cekTautan } from './berkas';
import { PenunjangService } from './penunjang.service';
import { UnitPenunjangService } from './unit.service';

const tgl = z.iso.date({ error: 'Format tanggal YYYY-MM-DD' });
const sumberDari = (h?: string) => (h === 'WEB' ? 'WEB' : 'APP') as 'WEB' | 'APP';
const unggahan = (maksMb: number) => FileInterceptor('berkas', { limits: { fileSize: maksMb * 1024 * 1024 } });

/** Layanan penunjang untuk pasien: katalog, slot, booking, bayar, HD, rehab, hasil. */
@ApiTags('Penunjang')
@Controller()
export class PenunjangController {
  constructor(private readonly penunjang: PenunjangService) {}

  @Get('penunjang/katalog')
  @Publik()
  @ApiOperation({ summary: 'Unit penunjang, layanan, harga, persiapan, dan paket MCU' })
  katalog() {
    return this.penunjang.katalog();
  }

  @Get('penunjang/:unit/slot')
  @Publik()
  @ApiOperation({ summary: 'Slot jam (atau kuota harian untuk lab) satu unit penunjang' })
  slot(@Param('unit') unit: string, @QueryZod(z.object({ dari: tgl.optional(), sampai: tgl.optional() })) q: { dari?: string; sampai?: string }) {
    return this.penunjang.slot(unit, q.dari, q.sampai);
  }

  @Post('booking/penunjang')
  @HanyaPasien()
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Daftar lab, radiologi/CT, atau MCU (MCU menunggu bayar di muka)' })
  buat(@PenggunaSaatIni() a: PenggunaAkun, @BodyZod(BuatBookingPenunjangSkema) d: BuatBookingPenunjang, @Headers('x-sumber') sumber?: string) {
    return this.penunjang.buat(a.sub, d, sumberDari(sumber));
  }

  @Get('penunjang/syarat-ginjal/:pasienId')
  @HanyaPasien()
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Syarat CT kontras: hasil ureum & kreatinin terakhir pasien' })
  syaratGinjal(@PenggunaSaatIni() a: PenggunaAkun, @Param('pasienId', ParseUUIDPipe) pasienId: string) {
    return this.penunjang.syaratGinjal(a.sub, pasienId);
  }

  @Post('booking/:kode/bayar')
  @HanyaPasien()
  @ApiBearerAuth()
  @HttpCode(200)
  @ApiOperation({ summary: 'Buat tagihan QRIS / virtual account (simulasi)' })
  bayar(@PenggunaSaatIni() a: PenggunaAkun, @Param('kode') kode: string, @BodyZod(BayarSkema) d: Bayar) {
    return this.penunjang.bayar(a.sub, kode, d.metode);
  }

  @Post('booking/:kode/bayar/simulasi-lunas')
  @HanyaPasien()
  @ApiBearerAuth()
  @HttpCode(200)
  @ApiOperation({ summary: 'MODE DEMO: tandai tagihan lunas (di produksi lewat webhook penyedia pembayaran)' })
  lunas(@PenggunaSaatIni() a: PenggunaAkun, @Param('kode') kode: string) {
    return this.penunjang.lunasSimulasi(a.sub, kode);
  }

  @Get('penunjang/order')
  @HanyaPasien()
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Order pemeriksaan dari dokter Firdaus yang belum dijadwalkan' })
  order(@PenggunaSaatIni() a: PenggunaAkun) {
    return this.penunjang.orderSaya(a.sub);
  }

  @Post('penunjang/pengantar')
  @HanyaPasien()
  @ApiBearerAuth()
  @ApiConsumes('multipart/form-data')
  @UseInterceptors(unggahan(8))
  @ApiOperation({ summary: 'Unggah foto surat pengantar dokter dari luar (diverifikasi petugas)' })
  pengantar(@PenggunaSaatIni() a: PenggunaAkun, @BodyZod(z.object({ pasienId: z.uuid() })) d: { pasienId: string }, @UploadedFile() berkas?: Express.Multer.File) {
    return this.penunjang.unggahPengantar(a.sub, d.pasienId, berkas);
  }

  @Get('hd/saya')
  @HanyaPasien()
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Jadwal rutin hemodialisa pasien di akun ini' })
  hd(@PenggunaSaatIni() a: PenggunaAkun) {
    return this.penunjang.hdSaya(a.sub);
  }

  @Post('booking/:kode/konfirmasi-hadir')
  @HanyaPasien()
  @ApiBearerAuth()
  @HttpCode(200)
  @ApiOperation({ summary: 'Pasien HD mengonfirmasi akan hadir' })
  konfirmasi(@PenggunaSaatIni() a: PenggunaAkun, @Param('kode') kode: string) {
    return this.penunjang.konfirmasiHadir(a.sub, kode);
  }

  @Post('booking/:kode/tukar')
  @HanyaPasien()
  @ApiBearerAuth()
  @HttpCode(200)
  @ApiOperation({ summary: 'Ajukan tukar jadwal HD (diputuskan petugas HD)' })
  tukar(@PenggunaSaatIni() a: PenggunaAkun, @Param('kode') kode: string, @BodyZod(PilihSlotSkema) d: PilihSlot) {
    return this.penunjang.ajukanTukar(a.sub, kode, d.slotId, d.alasan);
  }

  @Get('terapi/saya')
  @HanyaPasien()
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Paket sesi terapi rehab medik (kartu sesi)' })
  terapi(@PenggunaSaatIni() a: PenggunaAkun) {
    return this.penunjang.terapiSaya(a.sub);
  }

  @Post('terapi/:id/sesi')
  @HanyaPasien()
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Pilih jadwal sesi terapi berikutnya' })
  sesi(@PenggunaSaatIni() a: PenggunaAkun, @Param('id', ParseUUIDPipe) id: string, @BodyZod(PilihSlotSkema) d: PilihSlot) {
    return this.penunjang.pilihSesiTerapi(a.sub, id, d.slotId);
  }

  @Get('hasil')
  @HanyaPasien()
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Pemeriksaan lab, radiologi, dan MCU beserta jejak hasilnya' })
  hasil(@PenggunaSaatIni() a: PenggunaAkun) {
    return this.penunjang.hasilSaya(a.sub);
  }

  @Get('hasil/:id')
  @HanyaPasien()
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Struk hasil (hanya setelah divalidasi dokter)' })
  hasilDetail(@PenggunaSaatIni() a: PenggunaAkun, @Param('id', ParseUUIDPipe) id: string) {
    return this.penunjang.hasilDetail(a.sub, id);
  }

  @Get('hasil/:id/tautan')
  @HanyaPasien()
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Tautan unduh PDF hasil, berlaku 10 menit' })
  tautan(@PenggunaSaatIni() a: PenggunaAkun, @Param('id', ParseUUIDPipe) id: string) {
    return this.penunjang.tautanHasil(a.sub, id);
  }
}

/** Unduhan PDF bertanda tangan (dibuka di tab baru, tanpa header Authorization). */
@ApiTags('Penunjang')
@Publik()
@Controller('berkas')
export class BerkasController {
  constructor(private readonly prisma: PrismaService) {}

  @Get('hasil/:id')
  @ApiOperation({ summary: 'PDF hasil pemeriksaan (perlu token dari /hasil/:id/tautan)' })
  async hasil(@Param('id', ParseUUIDPipe) id: string, @Query('t') t: string | undefined, @Res() res: Response) {
    if (!t || !cekTautan(id, t)) throw new GalatBisnis('TAUTAN_KEDALUWARSA', 'Tautan sudah kedaluwarsa. Buka lagi dari aplikasi.', 403);
    const h = await this.prisma.hasilPenunjang.findUnique({ where: { id } });
    if (!h) throw tidakDitemukan('Hasil');
    const isi = await bacaBerkas(h.lokasiFile).catch(() => {
      throw tidakDitemukan('Berkas hasil');
    });
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `inline; filename="${h.nomor}.pdf"`);
    res.setHeader('Cache-Control', 'private, no-store');
    res.send(isi);
  }
}

/** Meja unit penunjang & meja validasi dokter. */
@ApiTags('Admin penunjang')
@ApiBearerAuth()
@HanyaPetugas('PETUGAS_PENUNJANG', 'DOKTER_PENUNJANG', 'MANAJEMEN', 'ADMISI')
@Controller('admin/penunjang')
export class UnitPenunjangController {
  constructor(private readonly unit: UnitPenunjangService) {}

  @Get('saya')
  @ApiOperation({ summary: 'Jenis unit kerja petugas yang masuk' })
  async saya(@PenggunaSaatIni() p: PenggunaPetugas) {
    return { jenis: await this.unit.jenisPetugas(p) };
  }

  @Get('papan/:jenis')
  @ApiOperation({ summary: 'Papan hari ini per jenis unit (LAB, RADIOLOGI, MCU, HD, REHAB)' })
  papan(@PenggunaSaatIni() p: PenggunaPetugas, @Param('jenis') jenis: string, @QueryZod(z.object({ tanggal: tgl.optional() })) q: { tanggal?: string }) {
    return this.unit.papan(p, jenis, q.tanggal);
  }

  @Get('validator/:jenis')
  @ApiOperation({ summary: 'Dokter penanggung jawab yang bisa memvalidasi hasil unit ini' })
  validator(@Param('jenis') jenis: string) {
    return this.unit.validatorUntuk(jenis);
  }

  @Post('booking/:kode/hasil')
  @HanyaPetugas('PETUGAS_PENUNJANG')
  @ApiConsumes('multipart/form-data')
  @UseInterceptors(unggahan(15))
  @ApiOperation({ summary: 'Unggah PDF hasil + nilai/kesan, lalu kirim ke dokter validator' })
  unggah(@PenggunaSaatIni() p: PenggunaPetugas, @Param('kode') kode: string, @BodyZod(UnggahHasilSkema) d: UnggahHasil, @UploadedFile() berkas?: Express.Multer.File) {
    return this.unit.unggahHasil(p, kode, berkas, d);
  }

  @Post('booking/:kode/:aksi')
  @HanyaPetugas('PETUGAS_PENUNJANG')
  @HttpCode(200)
  @ApiOperation({ summary: 'Ubah status pemeriksaan: hadir, mulai, selesai, tidak-hadir' })
  aksi(@PenggunaSaatIni() p: PenggunaPetugas, @Param('kode') kode: string, @Param('aksi') aksi: string) {
    if (!['hadir', 'mulai', 'selesai', 'tidak-hadir'].includes(aksi)) throw tidakDitemukan('Aksi');
    return this.unit.aksi(p, kode, aksi as 'hadir');
  }

  @Get('validasi')
  @HanyaPetugas('DOKTER_PENUNJANG', 'MANAJEMEN')
  @ApiOperation({ summary: 'Hasil yang menunggu validasi dokter' })
  antrean(@PenggunaSaatIni() p: PenggunaPetugas, @QueryZod(z.object({ jenis: z.string().max(12).optional() })) q: { jenis?: string }) {
    return this.unit.antreanValidasi(p, q.jenis);
  }

  @Post('hasil/:id/validasi')
  @HanyaPetugas('DOKTER_PENUNJANG')
  @HttpCode(200)
  @ApiOperation({ summary: 'Validasi & terbitkan hasil ke akun pasien (WhatsApp terkirim)' })
  validasi(@PenggunaSaatIni() p: PenggunaPetugas, @Param('id', ParseUUIDPipe) id: string, @BodyZod(ValidasiHasilSkema) d: ValidasiHasil) {
    return this.unit.validasi(p, id, d.catatanDokter);
  }

  @Post('hasil/:id/kembalikan')
  @HanyaPetugas('DOKTER_PENUNJANG')
  @HttpCode(200)
  @ApiOperation({ summary: 'Kembalikan hasil ke petugas unit untuk diperbaiki' })
  kembalikan(@PenggunaSaatIni() p: PenggunaPetugas, @Param('id', ParseUUIDPipe) id: string, @BodyZod(KembalikanHasilSkema) d: KembalikanHasil) {
    return this.unit.kembalikan(p, id, d.alasan);
  }

  @Get('hasil/:id/tautan')
  @ApiOperation({ summary: 'Tautan PDF hasil untuk petugas, berlaku 10 menit' })
  tautan(@PenggunaSaatIni() p: PenggunaPetugas, @Param('id', ParseUUIDPipe) id: string) {
    return this.unit.tautanHasil(p, id);
  }

  @Post('tukar/:id/:keputusan')
  @HanyaPetugas('PETUGAS_PENUNJANG')
  @HttpCode(200)
  @ApiOperation({ summary: 'Setujui atau tolak permintaan tukar jadwal HD' })
  tukar(@PenggunaSaatIni() p: PenggunaPetugas, @Param('id', ParseUUIDPipe) id: string, @Param('keputusan') keputusan: string) {
    if (keputusan !== 'setujui' && keputusan !== 'tolak') throw tidakDitemukan('Keputusan');
    return this.unit.putuskanTukar(p, id, keputusan === 'setujui');
  }
}
