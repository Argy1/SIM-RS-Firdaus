import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { sekarang } from '../common/waktu';

/** Tugas terjadwal yang ditampilkan di Integrasi → Tugas terjadwal (urutan tampil). */
export const DAFTAR_TUGAS = [
  { kunci: 'sesi-praktik', nama: 'Buat sesi praktik', keterangan: '14 hari ke depan', jadwal: '00.05' },
  { kunci: 'slot-hd', nama: 'Perpanjang jadwal HD rutin', keterangan: 'lab, radiologi, HD, MCU', jadwal: '00.15' },
  { kunci: 'pengingat', nama: 'Pengingat', keterangan: 'H-1, 2 jam, puasa, bayar, HD', jadwal: 'tiap menit' },
  { kunci: 'tagihan', nama: 'Tutup tagihan kedaluwarsa', keterangan: 'batas bayar MCU', jadwal: 'tiap menit' },
  { kunci: 'tutup-sesi', nama: 'Tutup sesi berakhir', keterangan: 'tandai tidak hadir', jadwal: 'tiap 5 menit' },
  { kunci: 'kirim-ulang', nama: 'Kirim ulang integrasi', keterangan: 'antrean gagal kirim', jadwal: 'tiap 30 detik' },
] as const;

export type KunciTugas = (typeof DAFTAR_TUGAS)[number]['kunci'];

type Jejak = { mulai: Date; durasiMs: number; berhasil: boolean; hasil: string };

/**
 * Mencatat jalannya tugas terjadwal. Jejak terakhir disimpan di memori; ke tabel
 * riwayat_tugas hanya bila tugas benar-benar mengerjakan sesuatu atau gagal, supaya tugas
 * yang berjalan tiap 30 detik tidak memenuhi tabel.
 */
@Injectable()
export class PencatatTugas {
  private readonly log = new Logger('Tugas');
  private readonly terakhir = new Map<string, Jejak>();

  constructor(private readonly prisma: PrismaService) {}

  /** `kerja` mengembalikan [ringkasan, adaPekerjaan]. */
  async jalankan(kunci: KunciTugas, kerja: () => Promise<[string, boolean]>): Promise<void> {
    const mulai = sekarang();
    const awal = Date.now();
    let jejak: Jejak;
    try {
      const [hasil, adaPekerjaan] = await kerja();
      jejak = { mulai, durasiMs: Date.now() - awal, berhasil: true, hasil };
      if (adaPekerjaan) await this.simpan(kunci, jejak);
    } catch (e) {
      jejak = { mulai, durasiMs: Date.now() - awal, berhasil: false, hasil: e instanceof Error ? e.message : String(e) };
      this.log.error(`${kunci}: ${jejak.hasil}`);
      await this.simpan(kunci, jejak);
    }
    this.terakhir.set(kunci, jejak);
  }

  private async simpan(kunci: string, j: Jejak) {
    try {
      await this.prisma.riwayatTugas.create({ data: { tugas: kunci, mulai: j.mulai, durasiMs: j.durasiMs, berhasil: j.berhasil, hasil: j.hasil.slice(0, 300) } });
    } catch {
      // Pencatatan tidak boleh menggagalkan tugasnya.
    }
  }

  async daftar() {
    return Promise.all(
      DAFTAR_TUGAS.map(async (t) => {
        const memori = this.terakhir.get(t.kunci);
        const db = await this.prisma.riwayatTugas.findFirst({ where: { tugas: t.kunci }, orderBy: { mulai: 'desc' } });
        const terakhir = memori ?? (db ? { mulai: db.mulai, durasiMs: db.durasiMs, berhasil: db.berhasil, hasil: db.hasil } : null);
        const kerjaTerakhir = db ? { mulai: db.mulai, berhasil: db.berhasil, hasil: db.hasil } : null;
        return { ...t, terakhir, kerjaTerakhir };
      }),
    );
  }
}
