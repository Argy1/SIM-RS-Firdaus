/**
 * Implementasi SIMULASI semua integrasi. Data diambil dari tabel sim_* (hasil seed),
 * sehingga perilakunya mirip sistem asli: peserta tidak aktif, rujukan kedaluwarsa, dsb.
 */
import { randomBytes, randomInt } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { jedaSimulasi, PencatatIntegrasi } from './pencatat.service';
import type {
  AntreanBpjsAdapter,
  NotifikasiAdapter,
  PasienSimrs,
  PaymentAdapter,
  SatusehatAdapter,
  SimrsAdapter,
  VclaimAdapter,
} from './kontrak';

const M = 'SIMULASI' as const;

@Injectable()
export class SimrsSimulasi implements SimrsAdapter {
  constructor(
    private readonly prisma: PrismaService,
    private readonly catat: PencatatIntegrasi,
  ) {}

  cariPasien(q: { metode: 'NIK' | 'NO_RM' | 'NO_BPJS'; nomor: string; tglLahir: Date }) {
    return this.catat.jalankan('SIMRS', 'cariPasien', M, { metode: q.metode, nomor: q.nomor }, async () => {
      await jedaSimulasi();
      const kolom = q.metode === 'NIK' ? 'nik' : q.metode === 'NO_RM' ? 'noRm' : 'noBpjs';
      return this.prisma.simPasienSimrs.findMany({ where: { [kolom]: q.nomor, tglLahir: q.tglLahir } });
    });
  }

  daftarkanPasien(p: Omit<PasienSimrs, 'noRm'>) {
    return this.catat.jalankan('SIMRS', 'daftarkanPasien', M, { nama: p.nama }, async () => {
      await jedaSimulasi();
      const terakhir = await this.prisma.simPasienSimrs.findFirst({ orderBy: { noRm: 'desc' } });
      const noRm = String(Number(terakhir?.noRm ?? '100000') + 1).padStart(6, '0');
      await this.prisma.simPasienSimrs.create({ data: { ...p, noRm } });
      return { noRm };
    });
  }
}

@Injectable()
export class VclaimSimulasi implements VclaimAdapter {
  constructor(
    private readonly prisma: PrismaService,
    private readonly catat: PencatatIntegrasi,
  ) {}

  cekPeserta(noKartu: string) {
    return this.catat.jalankan('VCLAIM', 'cekPeserta', M, { noKartu }, async () => {
      await jedaSimulasi();
      return this.prisma.simPesertaBpjs.findUnique({ where: { noKartu } });
    });
  }

  daftarRujukan(noKartu: string) {
    return this.catat.jalankan('VCLAIM', 'daftarRujukan', M, { noKartu }, async () => {
      await jedaSimulasi();
      return this.prisma.simRujukan.findMany({ where: { noKartu }, orderBy: { tglRujukan: 'desc' } });
    });
  }

  cariRujukan(noRujukan: string) {
    return this.catat.jalankan('VCLAIM', 'cariRujukan', M, { noRujukan }, async () => {
      await jedaSimulasi();
      return this.prisma.simRujukan.findUnique({ where: { noRujukan } });
    });
  }

  buatSep(p: { noKartu: string; noRujukan: string | null; tanggal: Date; poli: string; kodeBooking: string }) {
    return this.catat.jalankan('VCLAIM', 'buatSep', M, p, async () => {
      await jedaSimulasi();
      const tgl = p.tanggal.toISOString().slice(2, 10).replace(/-/g, '');
      return { noSep: `0904R001${tgl}V${String(randomInt(0, 999999)).padStart(6, '0')}` };
    });
  }
}

@Injectable()
export class AntreanBpjsSimulasi implements AntreanBpjsAdapter {
  constructor(private readonly catat: PencatatIntegrasi) {}

  tambahAntrean(p: Parameters<AntreanBpjsAdapter['tambahAntrean']>[0]) {
    return this.catat.jalankan('ANTREAN_BPJS', 'antrean/add', M, p, async () => {
      await jedaSimulasi();
    }, { payload: p, kodeBooking: p.kodeBooking });
  }

  updateWaktu(p: { kodeBooking: string; taskId: number; waktu: Date }) {
    return this.catat.jalankan('ANTREAN_BPJS', 'antrean/updatewaktu', M, { ...p, waktu: p.waktu.getTime() }, async () => {
      await jedaSimulasi();
    }, { payload: p, kodeBooking: p.kodeBooking });
  }

  batal(p: { kodeBooking: string; keterangan: string }) {
    return this.catat.jalankan('ANTREAN_BPJS', 'antrean/batal', M, p, async () => {
      await jedaSimulasi();
    }, { payload: p, kodeBooking: p.kodeBooking });
  }
}

@Injectable()
export class SatusehatSimulasi implements SatusehatAdapter {
  constructor(private readonly catat: PencatatIntegrasi) {}

  kirimKunjungan(p: Parameters<SatusehatAdapter['kirimKunjungan']>[0]) {
    return this.catat.jalankan('SATUSEHAT', 'Encounter', M, { kodeBooking: p.kodeBooking }, async () => {
      await jedaSimulasi();
      return { encounterId: crypto.randomUUID() };
    }, { payload: p, kodeBooking: p.kodeBooking });
  }
}

@Injectable()
export class PaymentSimulasi implements PaymentAdapter {
  constructor(private readonly catat: PencatatIntegrasi) {}

  buatTagihan(p: Parameters<PaymentAdapter['buatTagihan']>[0]) {
    return this.catat.jalankan('PAYMENT', 'buatTagihan', M, p, async () => {
      await jedaSimulasi();
      const referensi = `SIM-${randomBytes(6).toString('hex').toUpperCase()}`;
      const kodeBayar =
        p.metode === 'QRIS'
          ? `00020101021226SIMULASI${referensi}5303360540${p.jumlah}5802ID6304`
          : `8808${String(randomInt(0, 1e10)).padStart(12, '0')}`;
      return { referensi, kodeBayar };
    });
  }

  /** Simulasi: status pembayaran diubah lewat tombol "Bayar (simulasi)" di app, bukan di sini. */
  cekStatus(referensi: string) {
    return this.catat.jalankan('PAYMENT', 'cekStatus', M, { referensi }, async () => 'MENUNGGU' as const);
  }

  refund(referensi: string, jumlah: number) {
    return this.catat.jalankan('PAYMENT', 'refund', M, { referensi, jumlah }, async () => {
      await jedaSimulasi();
    });
  }
}

@Injectable()
export class NotifikasiSimulasi implements NotifikasiAdapter {
  constructor(private readonly catat: PencatatIntegrasi) {}

  /** Pesan tidak benar-benar dikirim; tersimpan dan tampil di "Kotak Masuk WA Simulasi". */
  kirimWa(p: { tujuan: string; isi: string }) {
    return this.catat.jalankan('NOTIFIKASI', 'kirimWa', M, { tujuan: p.tujuan }, async () => ({
      idPesan: `wamid.SIM${randomBytes(8).toString('hex')}`,
    }));
  }

  kirimPush(p: { pushToken: string | null; judul: string; isi: string }) {
    return this.catat.jalankan('NOTIFIKASI', 'kirimPush', M, { judul: p.judul, adaToken: Boolean(p.pushToken) }, async () => ({
      idPesan: `push-SIM${randomBytes(6).toString('hex')}`,
    }));
  }
}
