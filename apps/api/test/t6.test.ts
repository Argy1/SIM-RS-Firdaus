/**
 * Tes T6: pengingat terjadwal (rencana, kirim sekarang demo, tidak dobel), laporan + CSV,
 * dan integrasi (gangguan buatan → antre kirim ulang → pulih, uji koneksi, tugas terjadwal).
 * API dinyalakan dengan JAM_DEMO=09:30 dan tugas terjadwal mati (kirim ulang dipicu manual).
 */
import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { execSync, spawn, type ChildProcess } from 'node:child_process';
import path from 'node:path';

const PORT = 4106;
const DASAR = `http://localhost:${PORT}/api`;
const AKAR_API = path.resolve(__dirname, '..');
let server: ChildProcess;

async function api(metode: string, jalur: string, opsi: { body?: unknown; token?: string } = {}) {
  const res = await fetch(DASAR + jalur, {
    method: metode,
    headers: { 'Content-Type': 'application/json', ...(opsi.token ? { Authorization: `Bearer ${opsi.token}` } : {}) },
    body: opsi.body === undefined ? undefined : JSON.stringify(opsi.body),
  });
  const teks = await res.text();
  let data: any = null;
  try {
    data = teks ? JSON.parse(teks) : null;
  } catch {
    data = teks;
  }
  return { status: res.status, data, tipe: res.headers.get('content-type'), unduh: res.headers.get('content-disposition') };
}

// OTP punya jeda kirim ulang, jadi token per nomor disimpan untuk dipakai lagi.
const tokenCache = new Map<string, string>();
async function masuk(noHp: string) {
  if (tokenCache.has(noHp)) return tokenCache.get(noHp)!;
  const m = await api('POST', '/auth/otp/minta', { body: { noHp } });
  const v = await api('POST', '/auth/otp/verifikasi', { body: { noHp, kode: m.data.kodeDemo } });
  tokenCache.set(noHp, v.data.accessToken);
  return v.data.accessToken as string;
}
const petugas = async (username: string) => (await api('POST', '/auth/petugas/masuk', { body: { username, kataSandi: 'firdaus123' } })).data.accessToken as string;

async function sesiBesok(poli: string, penjamin: string, kecualiTanggal?: string) {
  const besok = new Date(Date.now() + 7 * 3600_000 + 86_400_000).toISOString().slice(0, 10);
  const r = await api('GET', `/jadwal/ketersediaan?poli=${poli}&penjamin=${penjamin}&dari=${besok}`);
  return r.data.sesi.find((s: any) => s.bisaDipesan && s.jenisKlinik === 'REGULER' && s.tanggal !== kecualiTanggal);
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
});

after(() => server?.kill());

let kodeBooking = '';
let tanggalBooking = '';

describe('pengingat terjadwal', () => {
  it('booking besok muncul di "Akan dikirim" sebagai Pengingat H-1 pukul 19.00', async () => {
    const token = await masuk('081200000001');
    const budi = (await api('GET', '/akun/pasien', { token })).data.find((p: any) => p.hubungan === 'DIRI_SENDIRI');
    const sesi = await sesiBesok('PD', 'UMUM');
    const b = await api('POST', '/booking/poli', { token, body: { pasienId: budi.id, sesiId: sesi.sesiId, penjamin: 'UMUM' } });
    assert.equal(b.status, 201, JSON.stringify(b.data));
    kodeBooking = b.data.kodeBooking;
    tanggalBooking = sesi.tanggal;

    const admisi = await petugas('admisi');
    const r = await api('GET', '/pengingat?tab=akan', { token: admisi });
    assert.equal(r.status, 200, JSON.stringify(r.data));
    assert.equal(r.data.kirimSekarangTersedia, true);
    const h1 = r.data.item.find((x: any) => x.kodeBooking === kodeBooking && x.kode === 'PENGINGAT_H1');
    assert.ok(h1, 'pengingat H-1 untuk booking besok');
    assert.equal(new Intl.DateTimeFormat('id-ID', { timeZone: 'Asia/Jakarta', hour: '2-digit', minute: '2-digit' }).format(new Date(h1.jadwal)).replace('.', ':'), '19:00');
    assert.equal(h1.variabel, undefined, 'variabel template tidak dibocorkan ke daftar');
  });

  it('kirim sekarang (demo) mengirim WA + push sekali saja, lalu pindah ke tab Terkirim', async () => {
    const admisi = await petugas('admisi');
    const akan = (await api('GET', '/pengingat?tab=akan', { token: admisi })).data.item.filter((x: any) => x.kodeBooking === kodeBooking);
    const kirim = await api('POST', '/pengingat/kirim-sekarang', { token: admisi, body: { kunci: akan.map((x: any) => x.kunci) } });
    assert.equal(kirim.status, 200, JSON.stringify(kirim.data));
    // Hanya pesan bertanggal hari ini (H-1 pukul 19.00); pengingat 2 jam milik besok tetap menunggu.
    assert.equal(kirim.data.terkirim, akan.filter((x: any) => x.kode === 'PENGINGAT_H1').length);

    const lagi = await api('POST', '/pengingat/kirim-sekarang', { token: admisi, body: { kunci: akan.map((x: any) => x.kunci) } });
    assert.equal(lagi.data.terkirim, 0, 'tidak ada pesan dobel');

    const terkirim = await api('GET', '/pengingat?tab=terkirim', { token: admisi });
    const baris = terkirim.data.item.find((x: any) => x.kodeBooking === kodeBooking && x.kode === 'PENGINGAT_H1');
    assert.ok(baris);
    assert.deepEqual([...baris.kanal].sort(), ['PUSH', 'WA']);

    const wa = await api('GET', '/simulasi/wa', { token: admisi });
    const pesan = wa.data.find((x: any) => x.kodeBooking === kodeBooking && x.templateKode === 'PENGINGAT_H1');
    assert.ok(pesan, 'masuk kotak WA demo');
    assert.equal(pesan.nama, 'Budi Santoso');
    assert.ok(pesan.push, 'membawa jejak push aplikasi');
  });

  it('template bisa dilihat semua petugas, diubah hanya manajemen/IT, dengan validasi', async () => {
    const perawat = await petugas('perawat.pd');
    const daftar = await api('GET', '/pengingat/template', { token: perawat });
    assert.equal(daftar.status, 200);
    const h1 = daftar.data.find((t: any) => t.kode === 'PENGINGAT_H1' && t.kanal === 'WA');
    assert.equal(h1.terjadwal, true);
    assert.equal((await api('PUT', `/pengingat/template/${h1.id}`, { token: perawat, body: { judul: h1.judul, isi: h1.isi, aktif: true } })).status, 403);
    const it = await petugas('it');
    assert.equal((await api('PUT', `/pengingat/template/${h1.id}`, { token: it, body: { judul: 'x', isi: h1.isi, aktif: true } })).status, 400);
    const ok = await api('PUT', `/pengingat/template/${h1.id}`, { token: it, body: { judul: h1.judul, isi: `${h1.isi} Sampai jumpa.`, aktif: true } });
    assert.equal(ok.status, 200, JSON.stringify(ok.data));
  });
});

describe('laporan', () => {
  it('laporan 7 hari berisi target proyek dan deret harian; hanya manajemen/IT', async () => {
    const perawat = await petugas('perawat.pd');
    assert.equal((await api('GET', '/laporan?periode=7', { token: perawat })).status, 403);
    const m = await petugas('manajemen');
    const r = await api('GET', '/laporan?periode=7', { token: m });
    assert.equal(r.status, 200, JSON.stringify(r.data));
    assert.equal(r.data.deret.length, 7);
    assert.equal(r.data.kpi.online.target, 50);
    assert.equal(r.data.kpi.taskBpjs.target, 95);
    assert.ok(Array.isArray(r.data.perPoli));
    assert.equal((await api('GET', '/laporan?periode=90', { token: m })).status, 400);
  });

  it('CSV diunduh sebagai lampiran dengan kepala kolom', async () => {
    const m = await petugas('manajemen');
    const r = await api('GET', '/laporan/csv?periode=hari', { token: m });
    assert.equal(r.status, 200);
    assert.match(r.tipe ?? '', /text\/csv/);
    assert.match(r.unduh ?? '', /attachment; filename="laporan-kunjungan-/);
    assert.match(String(r.data), /tanggal,kode_booking,poli,dokter,penjamin,sumber,status/);
  });
});

describe('integrasi: gangguan, kirim ulang, uji koneksi', () => {
  it('saat gangguan, antrean BPJS gagal dan diantrekan; setelah gangguan dihentikan, kirim ulang berhasil', async () => {
    const it = await petugas('it');
    const g = await api('POST', '/integrasi/gangguan', { token: it, body: { adapter: 'ANTREAN_BPJS', menit: 2 } });
    assert.equal(g.status, 201, JSON.stringify(g.data));

    const uji = await api('POST', '/integrasi/ANTREAN_BPJS/uji', { token: it });
    assert.equal(uji.data.berhasil, false);
    assert.match(uji.data.pesan, /503/);

    const token = await masuk('081200000001');
    const budi = (await api('GET', '/akun/pasien', { token })).data.find((p: any) => p.hubungan === 'DIRI_SENDIRI');
    const sesi = await sesiBesok('PD', 'BPJS', tanggalBooking);
    const b = await api('POST', '/booking/poli', {
      token,
      body: { pasienId: budi.id, sesiId: sesi.sesiId, penjamin: 'BPJS', noRujukan: '0118B0001126P000101' },
    });
    assert.equal(b.status, 201, 'booking pasien tetap berhasil walau BPJS terganggu: ' + JSON.stringify(b.data));

    const status = await api('GET', '/integrasi/status', { token: it });
    const bpjs = status.data.find((a: any) => a.id === 'ANTREAN_BPJS');
    assert.equal(bpjs.keadaan, 'GANGGUAN');
    assert.ok(bpjs.gangguanSampai);
    assert.ok(bpjs.antreKirimUlang >= 1);

    const antre = await api('GET', '/integrasi/kirim-ulang', { token: it });
    const item = antre.data.find((x: any) => x.kodeBooking === b.data.kodeBooking && x.operasi === 'antrean/add');
    assert.ok(item, 'antrean/add masuk antrean kirim ulang');

    // Kirim ulang saat gangguan masih ada: gagal lagi, tetap antre.
    const gagalLagi = await api('POST', `/integrasi/kirim-ulang/${item.id}`, { token: it });
    assert.equal(gagalLagi.data.gagal, 1);

    assert.equal((await api('DELETE', '/integrasi/gangguan/ANTREAN_BPJS', { token: it })).data.dihentikan, 1);
    const pulih = await api('POST', `/integrasi/kirim-ulang/${item.id}`, { token: it });
    assert.equal(pulih.data.terkirim, 1, JSON.stringify(pulih.data));

    const log = await api('GET', '/integrasi/log?adapter=ANTREAN_BPJS&take=5', { token: it });
    assert.equal(log.data[0].status, 'BERHASIL');
    assert.ok(log.data[0].percobaanKe >= 2, 'log mencatat percobaan ke berapa');
    const akhir = (await api('GET', '/integrasi/status', { token: it })).data.find((a: any) => a.id === 'ANTREAN_BPJS');
    assert.equal(akhir.keadaan, 'PULIH');
  });

  it('gangguan buatan hanya untuk IT; tugas terjadwal terdaftar', async () => {
    const m = await petugas('manajemen');
    assert.equal((await api('POST', '/integrasi/gangguan', { token: m, body: { adapter: 'SIMRS', menit: 2 } })).status, 403);
    const it = await petugas('it');
    assert.equal((await api('POST', '/integrasi/gangguan', { token: it, body: { adapter: 'SIMRS', menit: 7 } })).status, 400);
    const tugas = await api('GET', '/integrasi/tugas', { token: m });
    assert.equal(tugas.status, 200);
    assert.deepEqual(
      tugas.data.map((t: any) => t.kunci),
      ['sesi-praktik', 'slot-hd', 'pengingat', 'tagihan', 'tutup-sesi', 'kirim-ulang'],
    );
  });
});
