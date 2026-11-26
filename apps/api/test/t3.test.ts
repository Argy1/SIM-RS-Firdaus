/**
 * Tes alur hari kunjungan (T3): kiosk check-in, papan perawat, panggil/lewati/layani/selesai,
 * display TV, realtime, cuti dokter, dan verifikasi loket. API dinyalakan dengan JAM_DEMO=09:30
 * agar hasil tidak bergantung pada jam sebenarnya.
 */
import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { execSync, spawn, type ChildProcess } from 'node:child_process';
import path from 'node:path';
import { io, type Socket } from 'socket.io-client';

const PORT = 4101;
const DASAR = `http://localhost:${PORT}/api`;
const AKAR_API = path.resolve(__dirname, '..');
let server: ChildProcess;
let petugas: string;

async function api(metode: string, jalur: string, opsi: { body?: unknown; token?: string } = {}) {
  const res = await fetch(DASAR + jalur, {
    method: metode,
    headers: { 'Content-Type': 'application/json', ...(opsi.token ? { Authorization: `Bearer ${opsi.token}` } : {}) },
    body: opsi.body === undefined ? undefined : JSON.stringify(opsi.body),
  });
  const teks = await res.text();
  return { status: res.status, data: teks ? JSON.parse(teks) : null };
}

async function masuk(noHp: string) {
  const m = await api('POST', '/auth/otp/minta', { body: { noHp } });
  const v = await api('POST', '/auth/otp/verifikasi', { body: { noHp, kode: m.data.kodeDemo } });
  return v.data.accessToken as string;
}

/** Sesi hari ini (jam demo 09.30) yang masih bisa dipesan & sudah masuk jendela check-in. */
async function sesiHariIni() {
  const poli = (await api('GET', '/poli')).data as { kode: string }[];
  const hariIni = (await api('GET', '/kesehatan')).data.waktuRs.slice(0, 10);
  for (const p of poli) {
    const k = await api('GET', `/jadwal/ketersediaan?poli=${p.kode}&penjamin=UMUM&dari=${hariIni}&sampai=${hariIni}`);
    const s = k.data.sesi.find((x: any) => x.bisaDipesan && x.jenisKlinik === 'REGULER' && x.jamMulai <= '10:00');
    if (s) return { poli: p.kode, sesi: s };
  }
  return null;
}

before(async () => {
  execSync('pnpm db:seed', { cwd: AKAR_API, stdio: 'ignore', env: { ...process.env, SEED_DEMO_HARI_INI: 'false', JAM_DEMO: '09:30' } });
  server = spawn(process.execPath, ['dist/main.js'], {
    cwd: AKAR_API,
    env: { ...process.env, PORT: String(PORT), JOB_AKTIF: 'false', SIMULASI_JEDA_MS: '0', JAM_DEMO: '09:30' },
    stdio: 'ignore',
  });
  for (let i = 0; i < 60; i++) {
    try {
      if ((await fetch(`${DASAR}/kesehatan`)).ok) break;
    } catch {
      /* belum siap */
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  petugas = (await api('POST', '/auth/petugas/masuk', { body: { username: 'perawat.pd', kataSandi: 'firdaus123' } })).data.accessToken;
});

after(() => server?.kill());

describe('hari kunjungan', () => {
  let kode: string;
  let poli: string;
  let sesiId: string;
  let soket: Socket;
  const diterima: any[] = [];

  before(async () => {
    const pilih = await sesiHariIni();
    assert.ok(pilih, 'ada sesi hari ini yang bisa dipesan (jam demo 09.30)');
    poli = pilih.poli;
    sesiId = pilih.sesi.sesiId;
    const token = await masuk('081200000006');
    const pasien = (await api('GET', '/akun/pasien', { token })).data[0];
    const b = await api('POST', '/booking/poli', { token, body: { pasienId: pasien.id, sesiId, penjamin: 'UMUM' } });
    assert.equal(b.status, 201, JSON.stringify(b.data));
    kode = b.data.kodeBooking;

    soket = io(`http://localhost:${PORT}/realtime`, { transports: ['websocket'] });
    await new Promise<void>((r) => soket.on('connect', () => r()));
    await soket.timeout(5000).emitWithAck('gabung', [`poli:${poli}`, 'display:lantai-1', 'display:lantai-2', 'display:lantai-3']);
    soket.on('antrean', (d) => diterima.push(d));
  });

  after(() => soket?.close());

  it('kiosk: kode salah ditolak, kode benar menampilkan data & check-in berhasil', async () => {
    const salah = await api('POST', '/kiosk/cari', { body: { kode: 'FC-XXXXXX' } });
    assert.equal(salah.data.kode, 'KODE_TIDAK_DIKENAL');
    const cari = await api('POST', '/kiosk/cari', { body: { kode } });
    assert.equal(cari.status, 200, JSON.stringify(cari.data));
    assert.equal(cari.data.bisaCheckIn, true, cari.data.alasan);
    const ci = await api('POST', '/kiosk/check-in', { body: { kode } });
    assert.equal(ci.status, 200, JSON.stringify(ci.data));
    assert.ok(ci.data.nomorAntrean);
    const lagi = await api('POST', '/kiosk/check-in', { body: { kode } });
    assert.equal(lagi.data.kode, 'CHECKIN_SUDAH_CHECKIN');
  });

  it('kiosk menolak booking yang bukan hari ini dan mencatatnya untuk loket', async () => {
    const token = await masuk('081200000001');
    const budi = (await api('GET', '/akun/pasien', { token })).data.find((p: any) => p.hubungan === 'DIRI_SENDIRI');
    const besok = new Date(Date.now() + 7 * 3600_000 + 86_400_000).toISOString().slice(0, 10);
    const k = await api('GET', `/jadwal/ketersediaan?poli=PD&penjamin=UMUM&dari=${besok}`);
    const b = await api('POST', '/booking/poli', { token, body: { pasienId: budi.id, sesiId: k.data.sesi.find((s: any) => s.bisaDipesan).sesiId, penjamin: 'UMUM' } });
    const r = await api('POST', '/kiosk/check-in', { body: { kode: b.data.kodeBooking } });
    assert.equal(r.data.kode, 'CHECKIN_BUKAN_HARI_INI');
    const admisi = (await api('POST', '/auth/petugas/masuk', { body: { username: 'admisi', kataSandi: 'firdaus123' } })).data.accessToken;
    const loket = await api('GET', '/admin/loket', { token: admisi });
    assert.ok(loket.data.checkInGagal.some((g: any) => g.kodeBooking === b.data.kodeBooking));
  });

  it('papan: pasien ada di lajur menunggu', async () => {
    const p = await api('GET', `/admin/antrean/${poli}`, { token: petugas });
    const s = p.data.sesi.find((x: any) => x.sesiId === sesiId);
    assert.ok(s.lajur.menunggu.some((x: any) => x.kodeBooking === kode));
  });

  it('panggil → realtime & display ikut berubah; lewati → kembali antre; layani → selesai', async () => {
    const pg = await api('POST', `/admin/antrean/sesi/${sesiId}/panggil-berikutnya`, { token: petugas });
    assert.equal(pg.status, 200, JSON.stringify(pg.data));
    assert.ok(pg.data.lajur.dipanggil.some((x: any) => x.kodeBooking === kode));
    await new Promise((r) => setTimeout(r, 300));
    assert.ok(diterima.some((d) => d.kodeBooking === kode && d.panggil?.nomor), 'siaran realtime panggil diterima');

    const lantai = [1, 2, 3];
    const tampil = await Promise.all(lantai.map((l) => api('GET', `/display/lantai/${l}`)));
    assert.ok(tampil.some((t) => t.data.baris.some((b: any) => b.sesiId === sesiId && b.sedangDipanggil)));

    const lw = await api('POST', `/admin/antrean/booking/${kode}/lewati`, { token: petugas });
    assert.equal(lw.status, 200);
    assert.ok(lw.data.lajur.menunggu.find((x: any) => x.kodeBooking === kode).dilewati);

    await api('POST', `/admin/antrean/sesi/${sesiId}/panggil-berikutnya`, { token: petugas });
    const ly = await api('POST', `/admin/antrean/booking/${kode}/layani`, { token: petugas });
    assert.equal(ly.status, 200, JSON.stringify(ly.data));
    const sl = await api('POST', `/admin/antrean/booking/${kode}/selesai`, { token: petugas });
    assert.ok(sl.data.lajur.selesai.some((x: any) => x.kodeBooking === kode));

    const kosong = await api('POST', `/admin/antrean/sesi/${sesiId}/panggil-berikutnya`, { token: petugas });
    assert.equal(kosong.data.kode, 'ANTREAN_KOSONG');
  });

  it('ringkasan menghitung kunjungan hari ini', async () => {
    const r = await api('GET', '/admin/ringkasan', { token: petugas });
    assert.ok(r.data.total.terdaftar >= 1);
    assert.ok(r.data.total.selesai >= 1);
  });
});

describe('cuti dokter & loket', () => {
  it('cuti: pratinjau pasien terdampak, simpan → booking batal & pasien dikabari', async () => {
    const token = await masuk('081200000005');
    const rina = (await api('GET', '/akun/pasien', { token })).data[0];
    const besok = new Date(Date.now() + 7 * 3600_000 + 86_400_000 * 2).toISOString().slice(0, 10);
    const k = await api('GET', `/jadwal/ketersediaan?poli=PD&penjamin=UMUM&dari=${besok}`);
    const s = k.data.sesi.find((x: any) => x.bisaDipesan);
    const b = await api('POST', '/booking/poli', { token, body: { pasienId: rina.id, sesiId: s.sesiId, penjamin: 'UMUM' } });
    assert.equal(b.status, 201, JSON.stringify(b.data));

    const admisi = (await api('POST', '/auth/petugas/masuk', { body: { username: 'admisi', kataSandi: 'firdaus123' } })).data.accessToken;
    const pr = await api('POST', '/admin/cuti/pratinjau', { token: admisi, body: { dokterId: s.dokter.id, mulai: s.tanggal, selesai: s.tanggal } });
    assert.ok(pr.data.pasien.some((p: any) => p.kodeBooking === b.data.kodeBooking));
    const simpan = await api('POST', '/admin/cuti', { token: admisi, body: { dokterId: s.dokter.id, mulai: s.tanggal, selesai: s.tanggal, alasan: 'Seminar kedokteran' } });
    assert.equal(simpan.status, 201, JSON.stringify(simpan.data));

    const detail = await api('GET', `/booking/${b.data.kodeBooking}`, { token });
    assert.equal(detail.data.status, 'DIBATALKAN');
    const notif = await api('GET', '/notifikasi', { token });
    assert.ok(notif.data.item.some((n: any) => n.templateKode === 'DOKTER_CUTI'));
    const k2 = await api('GET', `/jadwal/ketersediaan?poli=PD&penjamin=UMUM&dari=${s.tanggal}&sampai=${s.tanggal}`);
    assert.equal(k2.data.sesi.find((x: any) => x.sesiId === s.sesiId).alasan, 'Dokter berhalangan praktik');
  });

  it('loket: data ganda dipilihkan No. RM, pasien baru dibuatkan No. RM', async () => {
    const admisi = (await api('POST', '/auth/petugas/masuk', { body: { username: 'admisi', kataSandi: 'firdaus123' } })).data.accessToken;
    const l = await api('GET', '/admin/loket', { token: admisi });
    const ganda = l.data.ganda[0];
    assert.deepEqual(ganda.kandidat.map((k: any) => k.noRm).sort(), ['065501', '112090']);
    const salah = await api('POST', `/admin/pasien/${ganda.id}/verifikasi`, { token: admisi, body: { noRm: '999999' } });
    assert.equal(salah.data.kode, 'RM_TIDAK_COCOK');
    const ok = await api('POST', `/admin/pasien/${ganda.id}/verifikasi`, { token: admisi, body: { noRm: '065501' } });
    assert.equal(ok.status, 200, JSON.stringify(ok.data));

    const baru = l.data.baru[0];
    const vb = await api('POST', `/admin/pasien/${baru.id}/verifikasi`, { token: admisi, body: {} });
    assert.equal(vb.status, 200, JSON.stringify(vb.data));
    assert.match(vb.data.noRm, /^\d{6}$/);
    const perawat = await api('GET', '/admin/loket', { token: petugas });
    assert.equal(perawat.status, 403, 'perawat tidak boleh membuka loket');
  });
});
