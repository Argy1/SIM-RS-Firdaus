import { Injectable } from '@nestjs/common';
import { NAMA_HARI, type Ketersediaan } from '@firdaus/shared';
import { PrismaService } from '../prisma/prisma.service';
import { PengaturanService } from '../common/pengaturan.service';
import { GalatBisnis, tidakDitemukan } from '../common/galat';
import { formatTanggal, hariIniRs, hariIso, sekarang, tambahHari, tanggal } from '../common/waktu';
import { hitungKetersediaan, STATUS_LEPAS_KUOTA, SUMBER_ONLINE, type AturanKetersediaan, type JenisKuota } from './ketersediaan';

const MAKS_RENTANG_HARI = 31;

@Injectable()
export class JadwalService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly pengaturan: PengaturanService,
  ) {}

  async aturan(): Promise<AturanKetersediaan> {
    const [hariKeDepan, tutup, bpjsKhusus] = await Promise.all([
      this.pengaturan.ambil('booking.hari_ke_depan'),
      this.pengaturan.ambil('booking.tutup_menit_sebelum_selesai'),
      this.pengaturan.ambil('klinik.bpjs_eksekutif'),
    ]);
    return { sekarang: sekarang(), hariIni: hariIniRs(), hariKeDepan, tutupMenitSebelumSelesai: tutup, bpjsDiKlinikKhusus: bpjsKhusus };
  }

  /** Jenis kuota berdasarkan kode penjamin: BPJS → JKN, selain itu non-JKN. */
  async jenisKuota(kodePenjamin?: string): Promise<JenisKuota> {
    if (!kodePenjamin) return 'NON_JKN';
    const p = await this.prisma.penjamin.findUnique({ where: { kode: kodePenjamin.toUpperCase() } });
    if (!p || !p.aktif) throw new GalatBisnis('PENJAMIN_TIDAK_VALID', 'Penjamin tidak dikenal.');
    return p.jenis === 'BPJS' ? 'JKN' : 'NON_JKN';
  }

  /** Jumlah booking online per sesi yang masih memakai kuota, dipisah JKN / non-JKN. */
  async terpakaiOnline(sesiId: string[], db: Pick<PrismaService, 'booking'> = this.prisma) {
    const baris = await db.booking.groupBy({
      by: ['sesiPraktikId', 'kuotaJkn'],
      where: { sesiPraktikId: { in: sesiId }, sumber: { in: [...SUMBER_ONLINE] }, status: { notIn: [...STATUS_LEPAS_KUOTA] } },
      _count: true,
    });
    const peta = new Map<string, { JKN: number; NON_JKN: number }>();
    for (const b of baris) {
      const item = peta.get(b.sesiPraktikId!) ?? { JKN: 0, NON_JKN: 0 };
      item[b.kuotaJkn ? 'JKN' : 'NON_JKN'] += b._count;
      peta.set(b.sesiPraktikId!, item);
    }
    return peta;
  }

  async ketersediaan(q: Ketersediaan) {
    const poli = await this.prisma.poli.findUnique({ where: { kode: q.poli.toUpperCase() } });
    if (!poli || !poli.aktif) throw tidakDitemukan('Poli');
    const aturan = await this.aturan();
    const dari = q.dari ? tanggal(q.dari) : aturan.hariIni;
    const sampai = q.sampai ? tanggal(q.sampai) : tambahHari(dari, 13);
    if (sampai < dari || (sampai.getTime() - dari.getTime()) / 86_400_000 > MAKS_RENTANG_HARI) {
      throw new GalatBisnis('RENTANG_TIDAK_VALID', `Rentang tanggal maksimal ${MAKS_RENTANG_HARI} hari.`, 400);
    }
    const jenis = await this.jenisKuota(q.penjamin);

    const sesi = await this.prisma.sesiPraktik.findMany({
      where: {
        tanggal: { gte: dari, lte: sampai },
        jadwal: { poliId: poli.id, aktif: true, ...(q.dokterId ? { dokterId: q.dokterId } : {}) },
      },
      include: { jadwal: { include: { dokter: true, poli: true } }, dokterPengganti: true },
      orderBy: [{ tanggal: 'asc' }, { jamMulai: 'asc' }],
    });
    const online = await this.terpakaiOnline(sesi.map((s) => s.id));

    return {
      poli: { kode: poli.kode, nama: poli.nama, lokasi: poli.lokasi },
      jenisKuota: jenis,
      dari: formatTanggal(dari),
      sampai: formatTanggal(sampai),
      sesi: sesi.map((s) => {
        const dokter = s.dokterPengganti ?? s.jadwal.dokter;
        return {
          sesiId: s.id,
          tanggal: formatTanggal(s.tanggal),
          hari: NAMA_HARI[hariIso(s.tanggal)],
          jamMulai: s.jamMulai,
          jamSelesai: s.jamSelesai,
          selesaiTentatif: s.jadwal.selesaiTentatif,
          jenisKlinik: s.jadwal.jenisKlinik,
          kodeAntrean: s.jadwal.kodeAntrean,
          catatan: s.jadwal.catatan,
          dokter: { id: dokter.id, nama: dokter.nama, spesialisasi: dokter.spesialisasi, pengganti: Boolean(s.dokterPengganti) },
          status: s.status,
          ...hitungKetersediaan(s, jenis, online.get(s.id)?.[jenis] ?? 0, aturan),
        };
      }),
    };
  }

  async dokter(id: string) {
    const dokter = await this.prisma.dokter.findUnique({
      where: { id },
      include: {
        jadwal: { where: { aktif: true }, include: { poli: true }, orderBy: [{ hari: 'asc' }, { jamMulai: 'asc' }] },
      },
    });
    if (!dokter || !dokter.aktif) throw tidakDitemukan('Dokter');
    const { jadwal, ...data } = dokter;
    return {
      ...data,
      jadwal: jadwal.map((j) => ({
        id: j.id,
        hari: j.hari,
        namaHari: NAMA_HARI[j.hari],
        jamMulai: j.jamMulai,
        jamSelesai: j.jamSelesai,
        selesaiTentatif: j.selesaiTentatif,
        jenisKlinik: j.jenisKlinik,
        catatan: j.catatan,
        poli: { kode: j.poli.kode, nama: j.poli.nama, lokasi: j.poli.lokasi },
      })),
    };
  }
}
