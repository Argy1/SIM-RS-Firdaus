import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

/** Nilai default bila kunci belum ada di tabel pengaturan (sama dengan seed). */
const BAWAAN = {
  'booking.hari_ke_depan': 30,
  'booking.tutup_menit_sebelum_selesai': 60,
  'booking.maks_aktif_per_pasien': 3,
  'booking.maks_per_poli_per_hari': 1,
  'kuota.persen_online_default': 70,
  'antrean.durasi_rata_menit': 10,
  'antrean.sisip_setelah_nomor': 3,
  'antrean.maks_panggil': 3,
  'checkin.buka_menit_sebelum': 60,
  'batal.min_jam_sebelum': 2,
  'ubah.maks_kali': 2,
  'bayar.batas_menit': 30,
  'sanksi.maks_tidak_hadir': 3,
  'sanksi.periode_hari': 30,
  'sanksi.blok_hari': 14,
  'bpjs.rujukan_berlaku_hari': 90,
  'otp.berlaku_menit': 5,
  'otp.maks_percobaan': 5,
  'klinik.bpjs_eksekutif': false,
  'pengingat.jam_h1': 19,
  'pengingat.jam_tenang_mulai': 21,
  'pengingat.jam_tenang_selesai': 6,
} as const;

export type KunciPengaturan = keyof typeof BAWAAN;
type Nilai<K extends KunciPengaturan> = (typeof BAWAAN)[K] extends number ? number : boolean;

/** Aturan bisnis yang bisa diubah admin. Di-cache 30 detik. */
@Injectable()
export class PengaturanService {
  private cache = new Map<string, unknown>();
  private dimuatPada = 0;

  constructor(private readonly prisma: PrismaService) {}

  async ambil<K extends KunciPengaturan>(kunci: K): Promise<Nilai<K>> {
    if (Date.now() - this.dimuatPada > 30_000) {
      const semua = await this.prisma.pengaturan.findMany();
      this.cache = new Map(semua.map((p) => [p.kunci, p.nilai]));
      this.dimuatPada = Date.now();
    }
    return (this.cache.get(kunci) ?? BAWAAN[kunci]) as Nilai<K>;
  }

  /** Paksa muat ulang (dipanggil setelah admin mengubah pengaturan). */
  segarkan() {
    this.dimuatPada = 0;
  }
}
