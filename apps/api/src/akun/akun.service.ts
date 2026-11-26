import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import type { HubungkanPasien, PasienBaru, UbahAkun } from '@firdaus/shared';
import { PrismaService } from '../prisma/prisma.service';
import { GalatBisnis, dilarang, tidakDitemukan } from '../common/galat';
import { formatTanggal, hariIniRs, tambahHari, tanggal } from '../common/waktu';
import { PengaturanService } from '../common/pengaturan.service';
import { SIMRS, VCLAIM, type SimrsAdapter, type VclaimAdapter } from '../integrasi/kontrak';

const MAKS_ANGGOTA = 10;
const STATUS_AKTIF = ['MENUNGGU_BAYAR', 'TERJADWAL', 'CHECK_IN', 'DIPANGGIL', 'DILAYANI'] as const;

export function hitungUmur(tglLahir: Date, pada: Date = hariIniRs()) {
  let umur = pada.getUTCFullYear() - tglLahir.getUTCFullYear();
  const belumUltah =
    pada.getUTCMonth() < tglLahir.getUTCMonth() ||
    (pada.getUTCMonth() === tglLahir.getUTCMonth() && pada.getUTCDate() < tglLahir.getUTCDate());
  return belumUltah ? umur - 1 : umur;
}

@Injectable()
export class AkunService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly pengaturan: PengaturanService,
    @Inject(SIMRS) private readonly simrs: SimrsAdapter,
    @Inject(VCLAIM) private readonly vclaim: VclaimAdapter,
  ) {}

  async saya(akunId: string) {
    const akun = await this.prisma.akun.findUniqueOrThrow({
      where: { id: akunId },
      include: { persetujuan: { orderBy: { dibuatPada: 'desc' }, take: 1 } },
    });
    return {
      id: akun.id,
      noHp: akun.noHp,
      nama: akun.nama,
      email: akun.email,
      bahasa: akun.bahasa,
      diblokirSampai: akun.diblokirSampai && akun.diblokirSampai > new Date() ? akun.diblokirSampai : null,
      versiPrivasiDisetujui: akun.persetujuan[0]?.versi ?? null,
    };
  }

  async ubah(akunId: string, data: UbahAkun) {
    await this.prisma.akun.update({ where: { id: akunId }, data });
    return this.saya(akunId);
  }

  async setuju(akunId: string, versi: string, ip?: string) {
    await this.prisma.persetujuan.create({ data: { akunId, versi, ip } });
    return this.saya(akunId);
  }

  async daftarPasien(akunId: string) {
    const tautan = await this.prisma.akunPasien.findMany({
      where: { akunId },
      include: { pasien: true },
      orderBy: [{ hubungan: 'asc' }, { dibuatPada: 'asc' }],
    });
    return tautan.map((t) => this.ringkasPasien(t.pasien, t.hubungan));
  }

  ringkasPasien(
    p: { id: string; noRm: string | null; nik: string | null; noBpjs: string | null; nama: string; tglLahir: Date; jenisKelamin: string; statusVerifikasi: string },
    hubungan?: string,
  ) {
    return {
      id: p.id,
      nama: p.nama,
      noRm: p.noRm,
      // NIK disamarkan saat dikirim ke aplikasi.
      nikSamaran: p.nik ? `${p.nik.slice(0, 4)}********${p.nik.slice(-4)}` : null,
      noBpjs: p.noBpjs,
      tglLahir: formatTanggal(p.tglLahir),
      umur: hitungUmur(p.tglLahir),
      jenisKelamin: p.jenisKelamin,
      statusVerifikasi: p.statusVerifikasi,
      hubungan,
    };
  }

  /** Pastikan pasien terhubung ke akun ini. Dipakai juga oleh modul booking. */
  async pastikanMilik(akunId: string, pasienId: string) {
    const t = await this.prisma.akunPasien.findUnique({
      where: { akunId_pasienId: { akunId, pasienId } },
      include: { pasien: true },
    });
    if (!t) throw dilarang('Pasien ini tidak terhubung dengan akun Anda.');
    return t.pasien;
  }

  private async cekBatasAnggota(akunId: string) {
    const n = await this.prisma.akunPasien.count({ where: { akunId } });
    if (n >= MAKS_ANGGOTA) throw new GalatBisnis('ANGGOTA_PENUH', `Satu akun maksimal mengelola ${MAKS_ANGGOTA} pasien.`);
  }

  /** Hubungkan pasien lama (sudah punya rekam medis) lewat pencarian di SIMRS. */
  async hubungkan(akunId: string, d: HubungkanPasien) {
    await this.cekBatasAnggota(akunId);
    const hasil = await this.simrs.cariPasien({ metode: d.metode, nomor: d.nomor, tglLahir: tanggal(d.tglLahir) });

    if (hasil.length === 0) {
      throw new GalatBisnis(
        'PASIEN_TIDAK_DITEMUKAN',
        'Data pasien tidak ditemukan. Periksa kembali nomor dan tanggal lahir, atau daftar sebagai pasien baru.',
        HttpStatus.NOT_FOUND,
        { saran: 'PASIEN_BARU' },
      );
    }

    let pasien;
    if (hasil.length > 1) {
      // Kemungkinan rekam medis ganda: tetap ditautkan, diselesaikan petugas rekam medis di loket.
      const s = hasil[0];
      pasien =
        (await this.prisma.pasien.findFirst({ where: { nik: s.nik, statusVerifikasi: 'GANDA' } })) ??
        (await this.prisma.pasien.create({
          data: {
            nik: s.nik,
            noBpjs: s.noBpjs,
            nama: s.nama,
            tempatLahir: s.tempatLahir,
            tglLahir: s.tglLahir,
            jenisKelamin: s.jenisKelamin,
            alamat: s.alamat,
            noHp: s.noHp,
            statusVerifikasi: 'GANDA',
            catatan: `Cocok dengan ${hasil.length} nomor RM: ${hasil.map((h) => h.noRm).join(', ')}. Perlu pengecekan rekam medis.`,
          },
        }));
    } else {
      const s = hasil[0];
      pasien =
        (await this.prisma.pasien.findUnique({ where: { noRm: s.noRm } })) ??
        (await this.prisma.pasien.create({
          data: {
            noRm: s.noRm,
            nik: s.nik,
            noBpjs: s.noBpjs,
            nama: s.nama,
            tempatLahir: s.tempatLahir,
            tglLahir: s.tglLahir,
            jenisKelamin: s.jenisKelamin,
            alamat: s.alamat,
            noHp: s.noHp,
            golonganDarah: s.golonganDarah,
            statusVerifikasi: 'TERVERIFIKASI',
          },
        }));
    }

    const sudah = await this.prisma.akunPasien.findUnique({ where: { akunId_pasienId: { akunId, pasienId: pasien.id } } });
    if (sudah) throw new GalatBisnis('SUDAH_TERHUBUNG', `${pasien.nama} sudah ada di daftar keluarga Anda.`, HttpStatus.CONFLICT);
    await this.prisma.akunPasien.create({ data: { akunId, pasienId: pasien.id, hubungan: d.hubungan } });
    await this.isiNamaAkun(akunId, pasien.nama, d.hubungan);

    return {
      ...this.ringkasPasien(pasien, d.hubungan),
      pesan:
        pasien.statusVerifikasi === 'GANDA'
          ? 'Data ditemukan lebih dari satu. Anda tetap bisa mendaftar; petugas akan merapikan data saat check-in.'
          : 'Pasien berhasil dihubungkan.',
    };
  }

  /** Daftarkan pasien yang belum pernah berobat. Wajib verifikasi identitas di loket saat kunjungan pertama. */
  async pasienBaru(akunId: string, d: PasienBaru) {
    await this.cekBatasAnggota(akunId);
    const diSimrs = await this.simrs.cariPasien({ metode: 'NIK', nomor: d.nik, tglLahir: tanggal(d.tglLahir) });
    if (diSimrs.length > 0) {
      throw new GalatBisnis(
        'PASIEN_SUDAH_ADA',
        'NIK ini sudah terdaftar sebagai pasien Firdaus Hospital. Gunakan menu "Hubungkan pasien lama".',
        HttpStatus.CONFLICT,
        { saran: 'HUBUNGKAN' },
      );
    }
    const adaLokal = await this.prisma.pasien.findFirst({ where: { nik: d.nik } });
    if (adaLokal) {
      throw new GalatBisnis(
        'NIK_TERPAKAI',
        'NIK ini sudah didaftarkan dari akun lain. Hubungi customer care bila Anda pemilik data ini.',
        HttpStatus.CONFLICT,
      );
    }
    const { hubungan, tglLahir, ...data } = d;
    const pasien = await this.prisma.pasien.create({
      data: { ...data, tglLahir: tanggal(tglLahir), statusVerifikasi: 'BARU' },
    });
    await this.prisma.akunPasien.create({ data: { akunId, pasienId: pasien.id, hubungan } });
    await this.isiNamaAkun(akunId, pasien.nama, hubungan);
    return {
      ...this.ringkasPasien(pasien, hubungan),
      pesan: 'Pasien baru tersimpan. Bawa KTP/KK asli saat kunjungan pertama untuk verifikasi di loket.',
    };
  }

  async lepas(akunId: string, pasienId: string) {
    await this.pastikanMilik(akunId, pasienId);
    const aktif = await this.prisma.booking.count({ where: { akunId, pasienId, status: { in: [...STATUS_AKTIF] } } });
    if (aktif > 0) {
      throw new GalatBisnis('MASIH_ADA_BOOKING', 'Pasien masih punya pendaftaran aktif. Batalkan dulu sebelum dihapus dari daftar.');
    }
    await this.prisma.akunPasien.delete({ where: { akunId_pasienId: { akunId, pasienId } } });
  }

  /** Status kepesertaan BPJS + daftar rujukan/surat kontrol (layar P11). */
  async bpjs(akunId: string, pasienId: string) {
    const pasien = await this.pastikanMilik(akunId, pasienId);
    if (!pasien.noBpjs) {
      return { punyaBpjs: false, peserta: null, rujukan: [] };
    }
    const [peserta, rujukan, poli, berlakuHari] = await Promise.all([
      this.vclaim.cekPeserta(pasien.noBpjs),
      this.vclaim.daftarRujukan(pasien.noBpjs),
      this.prisma.poli.findMany({ select: { kode: true, nama: true } }),
      this.pengaturan.ambil('bpjs.rujukan_berlaku_hari'),
    ]);
    const namaPoli = new Map(poli.map((p) => [p.kode, p.nama]));
    const hariIni = hariIniRs();
    return {
      punyaBpjs: true,
      peserta: peserta && {
        noKartu: peserta.noKartu,
        nama: peserta.nama,
        status: peserta.status,
        keteranganStatus: peserta.keteranganStatus,
        kelas: peserta.kelas,
        jenisPeserta: peserta.jenisPeserta,
        faskesTk1: peserta.faskesTk1,
      },
      rujukan: rujukan.map((r) => {
        const berlakuSampai = r.jenis === 'SURAT_KONTROL' ? r.tglRencana! : tambahHari(r.tglRujukan, berlakuHari);
        return {
          noRujukan: r.noRujukan,
          jenis: r.jenis,
          tglRujukan: formatTanggal(r.tglRujukan),
          tglRencana: r.tglRencana ? formatTanggal(r.tglRencana) : null,
          berlakuSampai: formatTanggal(berlakuSampai),
          masihBerlaku: berlakuSampai >= hariIni,
          poliTujuan: r.poliTujuan,
          namaPoliTujuan: namaPoli.get(r.poliTujuan) ?? r.poliTujuan,
          diagnosa: `${r.diagnosaKode} · ${r.diagnosaNama}`,
          asalFaskes: r.asalFaskes,
        };
      }),
    };
  }

  /** Akun baru belum punya nama: pakai nama pasien "diri sendiri". */
  private async isiNamaAkun(akunId: string, nama: string, hubungan: string) {
    if (hubungan !== 'DIRI_SENDIRI') return;
    await this.prisma.akun.updateMany({ where: { id: akunId, nama: null }, data: { nama } });
  }
}
