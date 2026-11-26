/** Tes unit aturan murni (tanpa database). Jalankan: pnpm test:unit */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  bolehPindahStatus,
  estimasiJamDilayani,
  formatNomorAntrean,
  formatRupiah,
  formatTanggalPanjang,
  noHpSkema,
  normalisasiNoHp,
} from '@firdaus/shared';
import { hitungKetersediaan, kuotaOnline, type SesiUntukCek } from '../src/jadwal/ketersediaan';
import { hariIso, tanggal, waktuRs } from '../src/common/waktu';

describe('state machine booking', () => {
  it('mengizinkan alur normal', () => {
    assert.ok(bolehPindahStatus('TERJADWAL', 'CHECK_IN'));
    assert.ok(bolehPindahStatus('CHECK_IN', 'DIPANGGIL'));
    assert.ok(bolehPindahStatus('DIPANGGIL', 'DILAYANI'));
    assert.ok(bolehPindahStatus('DILAYANI', 'SELESAI'));
    assert.ok(bolehPindahStatus('DIPANGGIL', 'CHECK_IN'), 'panggil ulang nanti');
  });
  it('menolak lompatan & status akhir', () => {
    assert.equal(bolehPindahStatus('TERJADWAL', 'SELESAI'), false);
    assert.equal(bolehPindahStatus('SELESAI', 'DIBATALKAN'), false);
    assert.equal(bolehPindahStatus('DILAYANI', 'DIBATALKAN'), false);
    assert.equal(bolehPindahStatus('DIBATALKAN', 'TERJADWAL'), false);
  });
});

describe('format', () => {
  it('nomor antrean & estimasi', () => {
    assert.equal(formatNomorAntrean('PDA', 12), 'PDA-012');
    assert.equal(estimasiJamDilayani('08:00', 1, 10), '08:00');
    assert.equal(estimasiJamDilayani('08:00', 12, 10), '09:50');
  });
  it('rupiah & tanggal', () => {
    assert.equal(formatRupiah(1000000), 'Rp1.000.000');
    assert.equal(formatTanggalPanjang('2026-11-25'), 'Rabu, 25 November 2026');
  });
  it('nomor HP dinormalkan', () => {
    assert.equal(normalisasiNoHp('+62 812-0000-0001'), '081200000001');
    assert.equal(normalisasiNoHp('6281200000001'), '081200000001');
    assert.equal(noHpSkema.safeParse('0812').success, false);
    assert.equal(noHpSkema.parse('0812-3456-7890'), '081234567890');
  });
});

describe('waktu WIB', () => {
  it('hari ISO & konversi jam', () => {
    assert.equal(hariIso(tanggal('2026-11-29')), 7); // Minggu
    assert.equal(hariIso(tanggal('2026-11-30')), 1); // Senin
    assert.equal(waktuRs(tanggal('2026-11-25'), '09:00').toISOString(), '2026-11-25T02:00:00.000Z');
  });
});

describe('ketersediaan kuota', () => {
  const sesi = (ubah: Partial<SesiUntukCek> = {}, klinik: 'REGULER' | 'EKSEKUTIF' = 'REGULER'): SesiUntukCek => ({
    tanggal: tanggal('2026-11-26'),
    jamMulai: '09:00',
    jamSelesai: '12:00',
    status: 'BUKA',
    kuotaJkn: 12,
    kuotaNonJkn: 6,
    terpakaiJkn: 0,
    terpakaiNonJkn: 0,
    jadwal: { jenisKlinik: klinik, persenOnline: 70, poli: { terimaBpjs: true } },
    ...ubah,
  });
  const aturan = {
    sekarang: new Date('2026-11-25T03:00:00Z'),
    hariIni: tanggal('2026-11-25'),
    hariKeDepan: 30,
    tutupMenitSebelumSelesai: 60,
    bpjsDiKlinikKhusus: false,
  };

  it('kuota online 70% dari kuota jenisnya', () => {
    assert.equal(kuotaOnline(12, 70), 8);
    assert.equal(kuotaOnline(1, 70), 1);
    assert.equal(kuotaOnline(0, 70), 0);
    const k = hitungKetersediaan(sesi(), 'JKN', 3, aturan);
    assert.equal(k.sisa, 5);
    assert.ok(k.bisaDipesan);
  });
  it('online penuh walau kuota loket masih ada', () => {
    const k = hitungKetersediaan(sesi({ terpakaiNonJkn: 4 }), 'NON_JKN', 4, aturan);
    assert.equal(k.bisaDipesan, false);
    assert.equal(k.alasan, 'Kuota online penuh');
  });
  it('BPJS tidak bisa di Poli Eksekutif', () => {
    const k = hitungKetersediaan(sesi({}, 'EKSEKUTIF'), 'JKN', 0, aturan);
    assert.equal(k.alasan, 'Khusus pasien umum/asuransi');
  });
  it('hari H ditutup 60 menit sebelum sesi selesai', () => {
    const hariH = { ...aturan, hariIni: tanggal('2026-11-26') };
    // 11:30 WIB = 04:30 UTC → sudah lewat batas 11:00
    assert.equal(hitungKetersediaan(sesi(), 'NON_JKN', 0, { ...hariH, sekarang: new Date('2026-11-26T04:30:00Z') }).bisaDipesan, false);
    // 10:30 WIB masih boleh
    assert.ok(hitungKetersediaan(sesi(), 'NON_JKN', 0, { ...hariH, sekarang: new Date('2026-11-26T03:30:00Z') }).bisaDipesan);
  });
  it('sesi cuti / tanggal lewat / terlalu jauh', () => {
    assert.equal(hitungKetersediaan(sesi({ status: 'CUTI' }), 'JKN', 0, aturan).alasan, 'Dokter berhalangan praktik');
    assert.equal(hitungKetersediaan(sesi({ tanggal: tanggal('2026-11-24') }), 'JKN', 0, aturan).alasan, 'Tanggal sudah lewat');
    assert.match(hitungKetersediaan(sesi({ tanggal: tanggal('2027-01-30') }), 'JKN', 0, aturan).alasan!, /H-30/);
  });
});
