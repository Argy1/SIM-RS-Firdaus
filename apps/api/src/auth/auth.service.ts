import { createHmac, randomInt, timingSafeEqual } from 'node:crypto';
import { HttpStatus, Injectable } from '@nestjs/common';
import { verify } from '@node-rs/argon2';
import type { MasukPetugas } from '@firdaus/shared';
import { PrismaService } from '../prisma/prisma.service';
import { PengaturanService } from '../common/pengaturan.service';
import { GalatBisnis } from '../common/galat';
import { NotifikasiService } from '../notifikasi/notifikasi.service';
import { TokenService } from './token.service';
import type { Pengguna, PenggunaPetugas } from './dekorator';

const JEDA_MINTA_ULANG_DETIK = 60;
const MAKS_OTP_PER_JAM = 5;
const VERSI_PRIVASI = '2026-11';

const hashOtp = (noHp: string, kode: string) =>
  createHmac('sha256', process.env.JWT_ACCESS_SECRET ?? 'firdaus').update(`${noHp}:${kode}`).digest('hex');

function samaAman(a: string, b: string) {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly pengaturan: PengaturanService,
    private readonly notifikasi: NotifikasiService,
    private readonly token: TokenService,
  ) {}

  // ── Pasien: OTP ──

  async mintaOtp(noHp: string) {
    const sejamLalu = new Date(Date.now() - 3_600_000);
    const terakhir = await this.prisma.otp.findMany({
      where: { noHp, dibuatPada: { gte: sejamLalu } },
      orderBy: { dibuatPada: 'desc' },
    });
    if (terakhir[0]) {
      const lewat = (Date.now() - terakhir[0].dibuatPada.getTime()) / 1000;
      if (lewat < JEDA_MINTA_ULANG_DETIK) {
        const tunggu = Math.ceil(JEDA_MINTA_ULANG_DETIK - lewat);
        throw new GalatBisnis('OTP_TERLALU_CEPAT', `Tunggu ${tunggu} detik sebelum meminta kode lagi.`, HttpStatus.TOO_MANY_REQUESTS, {
          tungguDetik: tunggu,
        });
      }
    }
    if (terakhir.length >= MAKS_OTP_PER_JAM) {
      throw new GalatBisnis('OTP_BATAS', 'Terlalu banyak permintaan kode. Coba lagi dalam 1 jam.', HttpStatus.TOO_MANY_REQUESTS);
    }

    const menit = await this.pengaturan.ambil('otp.berlaku_menit');
    const kode = String(randomInt(0, 1_000_000)).padStart(6, '0');
    await this.prisma.otp.create({
      data: { noHp, kodeHash: hashOtp(noHp, kode), kedaluwarsa: new Date(Date.now() + menit * 60_000) },
    });
    await this.notifikasi.kirim({ kode: 'OTP', noHp, variabel: { kode_otp: kode, menit }, kanal: ['WA'] });

    return {
      terkirimKe: noHp,
      berlakuDetik: menit * 60,
      kirimUlangDetik: JEDA_MINTA_ULANG_DETIK,
      // MODE DEMO: kode ikut dikembalikan agar presentasi lancar. Hapus di produksi.
      ...(process.env.OTP_TAMPILKAN_DEMO !== 'false' ? { kodeDemo: kode } : {}),
    };
  }

  async verifikasiOtp(noHp: string, kode: string, perangkat?: string) {
    const otp = await this.prisma.otp.findFirst({ where: { noHp, dipakai: false }, orderBy: { dibuatPada: 'desc' } });
    if (!otp || otp.kedaluwarsa < new Date()) {
      throw new GalatBisnis('OTP_KEDALUWARSA', 'Kode sudah tidak berlaku. Silakan minta kode baru.');
    }
    const maks = await this.pengaturan.ambil('otp.maks_percobaan');
    if (otp.percobaan >= maks) {
      throw new GalatBisnis('OTP_TERKUNCI', 'Terlalu banyak kode salah. Silakan minta kode baru.');
    }
    if (!samaAman(otp.kodeHash, hashOtp(noHp, kode))) {
      await this.prisma.otp.update({ where: { id: otp.id }, data: { percobaan: { increment: 1 } } });
      const sisa = maks - otp.percobaan - 1;
      throw new GalatBisnis('OTP_SALAH', `Kode salah. Sisa percobaan: ${sisa}.`, HttpStatus.UNPROCESSABLE_ENTITY, { sisaPercobaan: sisa });
    }
    await this.prisma.otp.update({ where: { id: otp.id }, data: { dipakai: true } });

    let akun = await this.prisma.akun.findUnique({ where: { noHp }, include: { persetujuan: true, _count: { select: { pasien: true } } } });
    const akunBaru = !akun;
    if (!akun) {
      akun = await this.prisma.akun.create({
        data: { noHp },
        include: { persetujuan: true, _count: { select: { pasien: true } } },
      });
    }
    await this.prisma.akun.update({ where: { id: akun.id }, data: { terakhirMasuk: new Date() } });

    const token = await this.token.terbitkan({ tipe: 'AKUN', sub: akun.id, noHp }, perangkat);
    return {
      ...token,
      akun: { id: akun.id, noHp: akun.noHp, nama: akun.nama },
      akunBaru,
      perluPersetujuan: !akun.persetujuan.some((p) => p.versi === VERSI_PRIVASI),
      versiPrivasi: VERSI_PRIVASI,
      perluHubungkanPasien: akun._count.pasien === 0,
    };
  }

  // ── Petugas ──

  async masukPetugas(m: MasukPetugas, perangkat?: string) {
    const petugas = await this.prisma.petugas.findUnique({ where: { username: m.username.toLowerCase() } });
    const cocok = petugas?.aktif ? await verify(petugas.hashKataSandi, m.kataSandi).catch(() => false) : false;
    if (!petugas || !cocok) {
      throw new GalatBisnis('LOGIN_GAGAL', 'Username atau kata sandi salah.', HttpStatus.UNAUTHORIZED);
    }
    await this.prisma.petugas.update({ where: { id: petugas.id }, data: { terakhirMasuk: new Date() } });
    await this.prisma.auditLog.create({ data: { petugasId: petugas.id, aksi: 'MASUK', entitas: 'petugas', entitasId: petugas.id } });
    const pengguna = this.penggunaPetugas(petugas);
    return { ...(await this.token.terbitkan(pengguna, perangkat)), petugas: { ...pengguna, nama: petugas.nama } };
  }

  private penggunaPetugas(p: { id: string; username: string; peran: PenggunaPetugas['peran']; poliId: string | null; unitPenunjangId: string | null }): PenggunaPetugas {
    return { tipe: 'PETUGAS', sub: p.id, username: p.username, peran: p.peran, poliId: p.poliId, unitId: p.unitPenunjangId };
  }

  // ── Token ──

  segarkan(refreshToken: string) {
    return this.token.segarkan(refreshToken, async (s): Promise<Pengguna> => {
      if (s.akunId) {
        const akun = await this.prisma.akun.findUniqueOrThrow({ where: { id: s.akunId } });
        return { tipe: 'AKUN', sub: akun.id, noHp: akun.noHp };
      }
      const petugas = await this.prisma.petugas.findUniqueOrThrow({ where: { id: s.petugasId! } });
      if (!petugas.aktif) throw new GalatBisnis('AKUN_NONAKTIF', 'Akun petugas dinonaktifkan.', HttpStatus.UNAUTHORIZED);
      return this.penggunaPetugas(petugas);
    });
  }

  keluar(refreshToken: string) {
    return this.token.cabut(refreshToken);
  }
}
