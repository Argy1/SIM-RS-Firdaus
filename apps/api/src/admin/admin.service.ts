import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import { formatTanggalPanjang, NAMA_HARI } from '@firdaus/shared';
import { PrismaService } from '../prisma/prisma.service';
import { GalatBisnis, tidakDitemukan } from '../common/galat';
import { formatTanggal, hariIniRs, hariIso, tambahHari, tanggal, waktuRs } from '../common/waktu';
import { SIMRS, type SimrsAdapter } from '../integrasi/kontrak';
import { BookingService, STATUS_AKTIF } from '../booking/booking.service';
import { StatusService } from '../booking/status.service';
import { NotifikasiService } from '../notifikasi/notifikasi.service';
import { RealtimeGateway } from '../realtime/realtime.gateway';
import { JadwalService } from '../jadwal/jadwal.service';
import { hitungKetersediaan } from '../jadwal/ketersediaan';

const jamWib = (d: Date) => Number(new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Jakarta', hour: '2-digit', hour12: false }).format(d));
const menit = (a: Date, b: Date) => (b.getTime() - a.getTime()) / 60000;
const rata = (x: number[]) => (x.length ? Math.round(x.reduce((a, b) => a + b, 0) / x.length) : null);

@Injectable()
export class AdminService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly booking: BookingService,
    private readonly status: StatusService,
    private readonly notifikasi: NotifikasiService,
    private readonly realtime: RealtimeGateway,
    private readonly jadwal: JadwalService,
    @Inject(SIMRS) private readonly simrs: SimrsAdapter,
  ) {}

  // ───────────────────────── Ringkasan hari ini ─────────────────────────

  async ringkasan() {
    const hariIni = hariIniRs();
    const [booking, sesi, cuti, pasienPerlu, integrasi] = await Promise.all([
      this.prisma.booking.findMany({
        where: { tanggal: hariIni, jenis: 'POLI', status: { notIn: ['DIBATALKAN', 'KEDALUWARSA'] } },
        include: { penjamin: true, sesiPraktik: { include: { jadwal: { include: { poli: true } } } } },
      }),
      this.prisma.sesiPraktik.findMany({ where: { tanggal: hariIni }, include: { jadwal: { include: { poli: true, dokter: true } } } }),
      this.prisma.cutiDokter.findMany({ where: { tanggalMulai: { lte: hariIni }, tanggalSelesai: { gte: hariIni } }, include: { dokter: true } }),
      this.prisma.pasien.groupBy({ by: ['statusVerifikasi'], where: { statusVerifikasi: { in: ['BARU', 'GANDA'] } }, _count: true }),
      this.prisma.logIntegrasi.groupBy({ by: ['adapter', 'status'], where: { waktu: { gte: new Date(Date.now() - 86_400_000) } }, _count: true }),
    ]);

    const online = booking.filter((b) => ['APP', 'WEB', 'MOBILE_JKN'].includes(b.sumber)).length;
    const perJenis = (j: string) => booking.filter((b) => b.penjamin.jenis === j).length;
    const tunggu = booking.filter((b) => b.checkInPada && b.dipanggilPada).map((b) => menit(b.checkInPada!, b.dipanggilPada!));
    const bpjsOk = integrasi.filter((i) => i.adapter === 'ANTREAN_BPJS' && i.status === 'BERHASIL').reduce((a, b) => a + b._count, 0);
    const bpjsSemua = integrasi.filter((i) => i.adapter === 'ANTREAN_BPJS').reduce((a, b) => a + b._count, 0);
    const gagalIntegrasi = integrasi.filter((i) => i.status === 'GAGAL').reduce((a, b) => a + b._count, 0);

    const jam = Array.from({ length: 14 }, (_, i) => i + 7);
    const perJam = jam.map((h) => ({
      jam: h,
      checkIn: booking.filter((b) => b.checkInPada && jamWib(b.checkInPada) === h).length,
      perkiraan: booking.filter((b) => b.estimasiDilayani && jamWib(b.estimasiDilayani) === h).length,
    }));

    const online2 = await this.jadwal.terpakaiOnline(sesi.map((s) => s.id));
    const aturan = await this.jadwal.aturan();
    const poliMap = new Map<string, { kode: string; nama: string; terdaftar: number; sisaOnline: number; tunggu: number[] }>();
    for (const s of sesi) {
      const p = s.jadwal.poli;
      const item = poliMap.get(p.kode) ?? { kode: p.kode, nama: p.nama, terdaftar: 0, sisaOnline: 0, tunggu: [] };
      const o = online2.get(s.id);
      item.sisaOnline += hitungKetersediaan(s, 'JKN', o?.JKN ?? 0, aturan).sisa + hitungKetersediaan(s, 'NON_JKN', o?.NON_JKN ?? 0, aturan).sisa;
      poliMap.set(p.kode, item);
    }
    for (const b of booking) {
      const item = poliMap.get(b.sesiPraktik!.jadwal.poli.kode);
      if (!item) continue;
      item.terdaftar++;
      if (b.checkInPada && b.dipanggilPada) item.tunggu.push(menit(b.checkInPada, b.dipanggilPada));
    }
    const bebanPoli = [...poliMap.values()]
      .filter((p) => p.terdaftar > 0)
      .sort((a, b) => b.terdaftar - a.terdaftar)
      .map(({ tunggu: t, ...p }) => ({ ...p, rataTungguMenit: rata(t) }));

    const perhatian: { tingkat: 'penting' | 'info'; judul: string; ket: string; tautan?: string }[] = [];
    for (const c of cuti) {
      perhatian.push({ tingkat: 'penting', judul: `${c.dokter.nama} cuti`, ket: c.alasan, tautan: '/jadwal' });
    }
    for (const p of bebanPoli.filter((x) => x.sisaOnline > 0 && x.sisaOnline <= 2)) {
      perhatian.push({ tingkat: 'info', judul: `Poli ${p.nama} hampir penuh`, ket: `Sisa ${p.sisaOnline} kuota online hari ini` });
    }
    const baru = pasienPerlu.find((p) => p.statusVerifikasi === 'BARU')?._count ?? 0;
    const ganda = pasienPerlu.find((p) => p.statusVerifikasi === 'GANDA')?._count ?? 0;
    if (baru + ganda) perhatian.push({ tingkat: 'info', judul: `${baru + ganda} data pasien perlu dicek`, ket: `${baru} pasien baru · ${ganda} kemungkinan ganda`, tautan: '/loket' });
    perhatian.push({
      tingkat: gagalIntegrasi ? 'penting' : 'info',
      judul: gagalIntegrasi ? `${gagalIntegrasi} panggilan integrasi gagal` : 'Integrasi (simulasi) normal',
      ket: `${integrasi.reduce((a, b) => a + b._count, 0)} panggilan dalam 24 jam`,
      tautan: '/integrasi',
    });

    return {
      tanggal: formatTanggal(hariIni),
      tanggalTeks: formatTanggalPanjang(formatTanggal(hariIni)),
      total: {
        terdaftar: booking.length,
        online,
        persenOnline: booking.length ? Math.round((online / booking.length) * 100) : 0,
        loket: booking.length - online,
        bpjs: perJenis('BPJS'),
        umum: perJenis('UMUM'),
        asuransi: booking.length - perJenis('BPJS') - perJenis('UMUM'),
        sudahCheckIn: booking.filter((b) => b.checkInPada).length,
        menunggu: booking.filter((b) => b.status === 'CHECK_IN').length,
        selesai: booking.filter((b) => b.status === 'SELESAI').length,
        tidakHadir: booking.filter((b) => b.status === 'TIDAK_HADIR').length,
        rataTungguMenit: rata(tunggu),
        kepatuhanTaskIdPersen: bpjsSemua ? Math.round((bpjsOk / bpjsSemua) * 1000) / 10 : null,
      },
      perJam,
      bebanPoli,
      perhatian,
    };
  }

  // ───────────────────────── Loket admisi ─────────────────────────

  async loket() {
    const hariIni = hariIniRs();
    const [ganda, baru, gagal] = await Promise.all([
      this.prisma.pasien.findMany({ where: { statusVerifikasi: 'GANDA' }, include: { akun: { include: { akun: true } }, booking: { where: { status: { in: STATUS_AKTIF } }, orderBy: { tanggal: 'asc' }, take: 1 } } }),
      this.prisma.pasien.findMany({ where: { statusVerifikasi: 'BARU' }, include: { akun: { include: { akun: true } }, booking: { where: { status: { in: STATUS_AKTIF } }, orderBy: { tanggal: 'asc' }, take: 1, include: { sesiPraktik: { include: { jadwal: { include: { poli: true } } } } } } } }),
      this.prisma.auditLog.findMany({ where: { aksi: 'CHECKIN_GAGAL', waktu: { gte: waktuRs(hariIni, '00:00') } }, orderBy: { waktu: 'desc' }, take: 10 }),
    ]);
    const kandidat = await Promise.all(
      ganda.map((p) => (p.nik ? this.simrs.cariPasien({ metode: 'NIK', nomor: p.nik, tglLahir: p.tglLahir }) : Promise.resolve([]))),
    );
    return {
      ganda: ganda.map((p, i) => ({
        id: p.id,
        nama: p.nama,
        nikSamaran: p.nik ? `${p.nik.slice(0, 4)}…${p.nik.slice(-4)}` : null,
        tglLahir: formatTanggal(p.tglLahir),
        catatan: p.catatan,
        akunNoHp: p.akun[0]?.akun.noHp ?? null,
        bookingTerdekat: p.booking[0] ? { kodeBooking: p.booking[0].kodeBooking, tanggal: formatTanggal(p.booking[0].tanggal) } : null,
        kandidat: kandidat[i].map((k) => ({
          noRm: k.noRm,
          nama: k.nama,
          tglLahir: formatTanggal(k.tglLahir),
          tempatLahir: k.tempatLahir,
          alamat: k.alamat,
          noBpjs: k.noBpjs,
          noHp: k.noHp,
        })),
      })),
      baru: baru.map((p) => ({
        id: p.id,
        nama: p.nama,
        nikSamaran: p.nik ? `${p.nik.slice(0, 4)}…${p.nik.slice(-4)}` : null,
        tglLahir: formatTanggal(p.tglLahir),
        tempatLahir: p.tempatLahir,
        alamat: p.alamat,
        jenisKelamin: p.jenisKelamin,
        akunNoHp: p.akun[0]?.akun.noHp ?? null,
        bookingTerdekat: p.booking[0]
          ? { kodeBooking: p.booking[0].kodeBooking, tanggal: formatTanggal(p.booking[0].tanggal), poli: p.booking[0].sesiPraktik?.jadwal.poli.nama ?? null, nomorAntrean: p.booking[0].nomorAntrean }
          : null,
      })),
      checkInGagal: gagal.filter((g, i, semua) => semua.findIndex((x) => x.entitasId === g.entitasId) === i).map((g) => ({ kodeBooking: g.entitasId, waktu: g.waktu, ...(g.sesudah as { alasan: string; pesan: string }) })),
    };
  }

  /** Verifikasi identitas di loket: pasien baru dibuatkan No. RM; pasien ganda dipilihkan No. RM. */
  async verifikasi(pasienId: string, noRm: string | undefined, petugasId: string) {
    const p = await this.prisma.pasien.findUnique({ where: { id: pasienId } });
    if (!p) throw tidakDitemukan('Pasien');
    if (p.statusVerifikasi === 'TERVERIFIKASI') throw new GalatBisnis('SUDAH_TERVERIFIKASI', 'Pasien ini sudah terverifikasi.', HttpStatus.CONFLICT);
    let rmDipakai: string;
    if (p.statusVerifikasi === 'GANDA') {
      if (!noRm) throw new GalatBisnis('RM_WAJIB', 'Pilih nomor rekam medis yang dipakai.', HttpStatus.BAD_REQUEST);
      const cocok = p.nik ? await this.simrs.cariPasien({ metode: 'NIK', nomor: p.nik, tglLahir: p.tglLahir }) : [];
      if (!cocok.some((c) => c.noRm === noRm)) throw new GalatBisnis('RM_TIDAK_COCOK', 'Nomor RM bukan salah satu kandidat pasien ini.');
      const pemilik = await this.prisma.pasien.findUnique({ where: { noRm } });
      if (pemilik) throw new GalatBisnis('RM_TERPAKAI', `No. RM ${noRm} sudah dipakai pasien lain di Firdaus Care. Teruskan ke petugas rekam medis.`, HttpStatus.CONFLICT);
      rmDipakai = noRm;
    } else {
      rmDipakai = (
        await this.simrs.daftarkanPasien({
          nik: p.nik,
          noBpjs: p.noBpjs,
          nama: p.nama,
          tempatLahir: p.tempatLahir,
          tglLahir: p.tglLahir,
          jenisKelamin: p.jenisKelamin,
          alamat: p.alamat,
          noHp: p.noHp,
          golonganDarah: p.golonganDarah,
        })
      ).noRm;
    }
    const sesudah = await this.prisma.pasien.update({
      where: { id: p.id },
      data: { noRm: rmDipakai, statusVerifikasi: 'TERVERIFIKASI', catatan: null },
    });
    await this.prisma.auditLog.create({
      data: { petugasId, aksi: 'VERIFIKASI_PASIEN', entitas: 'pasien', entitasId: p.id, sebelum: { statusVerifikasi: p.statusVerifikasi, noRm: p.noRm }, sesudah: { statusVerifikasi: 'TERVERIFIKASI', noRm: rmDipakai } },
    });
    this.realtime.siarkan(['admin'], 'loket', { pasienId: p.id });
    return { id: sesudah.id, nama: sesudah.nama, noRm: rmDipakai, pesan: `${sesudah.nama} terverifikasi dengan No. RM ${rmDipakai}.` };
  }

  /** Cari booking hari ini atau mendatang lewat kode, nama, NIK, atau No. RM. */
  async cari(q: string) {
    const kata = q.trim();
    if (kata.length < 3) return [];
    const b = await this.prisma.booking.findMany({
      where: {
        tanggal: { gte: tambahHari(hariIniRs(), -1) },
        OR: [
          { kodeBooking: { contains: kata.toUpperCase() } },
          { pasien: { nama: { contains: kata, mode: 'insensitive' } } },
          { pasien: { noRm: kata } },
          { pasien: { nik: kata } },
        ],
      },
      include: { pasien: true, sesiPraktik: { include: { jadwal: { include: { poli: true } } } } },
      orderBy: { tanggal: 'asc' },
      take: 10,
    });
    return b.map((x) => ({
      kodeBooking: x.kodeBooking,
      nama: x.pasien.nama,
      noRm: x.pasien.noRm,
      tanggal: formatTanggal(x.tanggal),
      poli: x.sesiPraktik?.jadwal.poli.nama ?? x.jenis,
      poliKode: x.sesiPraktik?.jadwal.poli.kode ?? null,
      nomorAntrean: x.nomorAntrean,
      status: x.status,
    }));
  }

  // ───────────────────────── Jadwal & cuti ─────────────────────────

  async jadwalMingguan(poliKode: string, mulaiTeks?: string) {
    const poli = await this.prisma.poli.findUnique({ where: { kode: poliKode.toUpperCase() } });
    if (!poli) throw tidakDitemukan('Poli');
    const acuan = mulaiTeks ? tanggal(mulaiTeks) : hariIniRs();
    const senin = tambahHari(acuan, 1 - hariIso(acuan));
    const minggu = tambahHari(senin, 6);
    const jadwal = await this.prisma.jadwalPraktik.findMany({
      where: { poliId: poli.id, aktif: true },
      include: { dokter: true, sesi: { where: { tanggal: { gte: senin, lte: minggu } } } },
      orderBy: [{ hari: 'asc' }, { jamMulai: 'asc' }],
    });
    const cuti = await this.prisma.cutiDokter.findMany({
      where: { dokterId: { in: [...new Set(jadwal.map((j) => j.dokterId))] }, tanggalSelesai: { gte: senin }, tanggalMulai: { lte: minggu } },
    });
    const perDokter = new Map<string, { dokter: { id: string; nama: string; spesialisasi: string }; slot: Record<number, unknown[]> }>();
    for (const j of jadwal) {
      const item = perDokter.get(j.dokterId) ?? { dokter: { id: j.dokter.id, nama: j.dokter.nama, spesialisasi: j.dokter.spesialisasi }, slot: {} };
      const s = j.sesi[0];
      (item.slot[j.hari] ??= []).push({
        jadwalId: j.id,
        jamMulai: j.jamMulai,
        jamSelesai: j.jamSelesai,
        selesaiTentatif: j.selesaiTentatif,
        jenisKlinik: j.jenisKlinik,
        catatan: j.catatan,
        sesiId: s?.id ?? null,
        status: s?.status ?? null,
        terisi: s ? s.terpakaiJkn + s.terpakaiNonJkn : 0,
        kuota: j.kuotaJkn + j.kuotaNonJkn,
      });
      perDokter.set(j.dokterId, item);
    }
    return {
      poli: { kode: poli.kode, nama: poli.nama },
      senin: formatTanggal(senin),
      hari: Array.from({ length: 7 }, (_, i) => ({ hari: i + 1, nama: NAMA_HARI[i + 1], tanggal: formatTanggal(tambahHari(senin, i)) })),
      dokter: [...perDokter.values()],
      cuti: cuti.map((c) => ({ id: c.id, dokterId: c.dokterId, mulai: formatTanggal(c.tanggalMulai), selesai: formatTanggal(c.tanggalSelesai), alasan: c.alasan })),
    };
  }

  private async bookingTerdampak(dokterId: string, mulai: Date, selesai: Date) {
    return this.prisma.booking.findMany({
      where: {
        status: { in: ['MENUNGGU_BAYAR', 'TERJADWAL'] },
        sesiPraktik: { tanggal: { gte: mulai, lte: selesai }, jadwal: { dokterId }, dokterPenggantiId: null },
      },
      include: { pasien: true, penjamin: true, sesiPraktik: true },
      orderBy: [{ tanggal: 'asc' }, { urutan: 'asc' }],
    });
  }

  async pratinjauCuti(dokterId: string, mulai: string, selesai: string) {
    const b = await this.bookingTerdampak(dokterId, tanggal(mulai), tanggal(selesai));
    return {
      jumlah: b.length,
      pasien: b.map((x) => ({
        kodeBooking: x.kodeBooking,
        nomorAntrean: x.nomorAntrean,
        nama: x.pasien.nama,
        penjamin: x.penjamin.jenis === 'BPJS' ? 'BPJS' : x.penjamin.nama,
        tanggal: formatTanggal(x.tanggal),
        jam: x.sesiPraktik?.jamMulai ?? null,
      })),
    };
  }

  /** Simpan cuti: sesi ditutup, booking terdampak dibatalkan & pasien dikabari dengan tawaran pindah. */
  async simpanCuti(d: { dokterId: string; mulai: string; selesai: string; alasan: string }, petugasId: string) {
    const mulai = tanggal(d.mulai);
    const selesai = tanggal(d.selesai);
    if (selesai < mulai) throw new GalatBisnis('TANGGAL_TIDAK_VALID', 'Tanggal selesai tidak boleh sebelum tanggal mulai.', HttpStatus.BAD_REQUEST);
    const dokter = await this.prisma.dokter.findUnique({ where: { id: d.dokterId } });
    if (!dokter) throw tidakDitemukan('Dokter');
    const terdampak = await this.bookingTerdampak(d.dokterId, mulai, selesai);

    const perubahan = await this.prisma.$transaction(async (tx) => {
      await tx.cutiDokter.create({ data: { dokterId: d.dokterId, tanggalMulai: mulai, tanggalSelesai: selesai, alasan: d.alasan, dibuatOleh: petugasId } });
      await tx.sesiPraktik.updateMany({
        where: { tanggal: { gte: mulai, lte: selesai }, jadwal: { dokterId: d.dokterId }, dokterPenggantiId: null },
        data: { status: 'CUTI' },
      });
      const hasil = [];
      for (const b of terdampak) {
        hasil.push({ b, p: await this.booking.batalDalamTx(tx, b, 'Dokter berhalangan (cuti)', { petugasId, catatan: `Cuti: ${d.alasan}` }) });
      }
      await tx.auditLog.create({ data: { petugasId, aksi: 'INPUT_CUTI', entitas: 'dokter', entitasId: d.dokterId, sesudah: { ...d, terdampak: terdampak.length } } });
      return hasil;
    });

    for (const { b, p } of perubahan) {
      await this.status.kirimTaskBpjs(p, b.penjamin.jenis === 'BPJS', 'Dokter cuti');
      await this.notifikasi.kirim({
        kode: 'DOKTER_CUTI',
        akunId: b.akunId,
        bookingId: b.id,
        variabel: { nama: b.pasien.nama, dokter: dokter.nama, tanggal: formatTanggalPanjang(formatTanggal(b.tanggal)), kode_booking: b.kodeBooking },
      });
    }
    this.realtime.siarkan(['admin'], 'jadwal', { dokterId: d.dokterId });
    return { dokter: dokter.nama, pasienDikabari: perubahan.length, pesan: `Cuti ${dokter.nama} tersimpan. ${perubahan.length} pasien dikabari lewat WhatsApp & aplikasi.` };
  }

  async dokterPoli(poliKode: string) {
    const j = await this.prisma.jadwalPraktik.findMany({
      where: { poli: { kode: poliKode.toUpperCase() }, aktif: true },
      include: { dokter: true },
      distinct: ['dokterId'],
    });
    return j.map((x) => ({ id: x.dokter.id, nama: x.dokter.nama, spesialisasi: x.dokter.spesialisasi }));
  }
}
