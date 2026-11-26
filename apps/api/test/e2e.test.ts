/**
 * Tes ujung-ke-ujung lewat HTTP. Menjalankan seed ulang (MENGOSONGKAN data demo),
 * lalu menyalakan API hasil build di port 4100.
 * Jalankan: pnpm test:e2e   (butuh PostgreSQL Docker menyala)
 */
import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { execSync, spawn, type ChildProcess } from 'node:child_process';
import path from 'node:path';

const PORT = 4100;
const DASAR = `http://localhost:${PORT}/api`;
const AKAR_API = path.resolve(__dirname, '..');
let server: ChildProcess;

type Jawaban = { status: number; data: any };

async function api(metode: string, jalur: string, opsi: { body?: unknown; token?: string; header?: Record<string, string> } = {}): Promise<Jawaban> {
  const res = await fetch(DASAR + jalur, {
    method: metode,
    headers: {
      'Content-Type': 'application/json',
      ...(opsi.token ? { Authorization: `Bearer ${opsi.token}` } : {}),
      ...opsi.header,
    },
    body: opsi.body === undefined ? undefined : JSON.stringify(opsi.body),
  });
  const teks = await res.text();
  return { status: res.status, data: teks ? JSON.parse(teks) : null };
}

async function masuk(noHp: string): Promise<string> {
  const minta = await api('POST', '/auth/otp/minta', { body: { noHp } });
  assert.equal(minta.status, 200, JSON.stringify(minta.data));
  const v = await api('POST', '/auth/otp/verifikasi', { body: { noHp, kode: minta.data.kodeDemo } });
  assert.equal(v.status, 200, JSON.stringify(v.data));
  return v.data.accessToken;
}

async function pasienDiri(token: string) {
  const r = await api('GET', '/akun/pasien', { token });
  return r.data.find((p: any) => p.hubungan === 'DIRI_SENDIRI');
}

/** Sesi pertama yang bisa dipesan (bukan hari ini, agar tidak terpengaruh jam tutup). */
async function cariSesi(poli: string, penjamin: string, syarat: (s: any) => boolean = () => true) {
  const besok = new Date(Date.now() + 7 * 3600_000 + 86_400_000).toISOString().slice(0, 10);
  const r = await api('GET', `/jadwal/ketersediaan?poli=${poli}&penjamin=${penjamin}&dari=${besok}`);
  assert.equal(r.status, 200, JSON.stringify(r.data));
  return r.data.sesi.find((s: any) => s.bisaDipesan && syarat(s));
}

before(async () => {
  execSync('pnpm db:seed', { cwd: AKAR_API, stdio: 'ignore', env: { ...process.env, SEED_DEMO_HARI_INI: 'false' } });
  server = spawn(process.execPath, ['dist/main.js'], {
    cwd: AKAR_API,
    env: { ...process.env, PORT: String(PORT), JOB_AKTIF: 'false', SIMULASI_JEDA_MS: '0', OTP_TAMPILKAN_DEMO: 'true' },
    stdio: 'ignore',
  });
  for (let i = 0; i < 60; i++) {
    try {
      if ((await fetch(`${DASAR}/kesehatan`)).ok) return;
    } catch {
      /* belum siap */
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error('API tidak menyala');
});

after(() => {
  server?.kill();
});

describe('auth', () => {
  it('OTP salah ditolak, benar diterima, minta ulang terlalu cepat ditolak', async () => {
    const noHp = '089900000001';
    const minta = await api('POST', '/auth/otp/minta', { body: { noHp } });
    assert.equal(minta.status, 200);
    const salah = await api('POST', '/auth/otp/verifikasi', { body: { noHp, kode: minta.data.kodeDemo === '000000' ? '111111' : '000000' } });
    assert.equal(salah.data.kode, 'OTP_SALAH');
    const ulang = await api('POST', '/auth/otp/minta', { body: { noHp } });
    assert.equal(ulang.status, 429);
    const benar = await api('POST', '/auth/otp/verifikasi', { body: { noHp, kode: minta.data.kodeDemo } });
    assert.equal(benar.status, 200);
    assert.equal(benar.data.akunBaru, true);
    assert.equal(benar.data.perluHubungkanPasien, true);
  });

  it('endpoint terlindungi & pemisahan pasien/petugas', async () => {
    assert.equal((await api('GET', '/akun/saya')).status, 401);
    const gagal = await api('POST', '/auth/petugas/masuk', { body: { username: 'admisi', kataSandi: 'salah' } });
    assert.equal(gagal.status, 401);
    const petugas = await api('POST', '/auth/petugas/masuk', { body: { username: 'admisi', kataSandi: 'firdaus123' } });
    assert.equal(petugas.status, 200);
    assert.equal((await api('GET', '/akun/saya', { token: petugas.data.accessToken })).status, 403);
    assert.equal((await api('GET', '/integrasi/status', { token: petugas.data.accessToken })).status, 403, 'admisi bukan IT');
    const it = await api('POST', '/auth/petugas/masuk', { body: { username: 'it', kataSandi: 'firdaus123' } });
    const status = await api('GET', '/integrasi/status', { token: it.data.accessToken });
    assert.equal(status.status, 200);
    assert.equal(status.data.length, 6);
  });

  it('refresh token dirotasi', async () => {
    const minta = await api('POST', '/auth/otp/minta', { body: { noHp: '089900000002' } });
    const v = await api('POST', '/auth/otp/verifikasi', { body: { noHp: '089900000002', kode: minta.data.kodeDemo } });
    const r1 = await api('POST', '/auth/refresh', { body: { refreshToken: v.data.refreshToken } });
    assert.equal(r1.status, 200);
    const pakaiLagi = await api('POST', '/auth/refresh', { body: { refreshToken: v.data.refreshToken } });
    assert.equal(pakaiLagi.status, 401, 'refresh token lama tidak boleh dipakai ulang');
  });
});

describe('akun & keluarga', () => {
  it('hubungkan pasien lama lewat NIK + tanggal lahir', async () => {
    const token = await masuk('081200000002');
    const salahTgl = await api('POST', '/akun/pasien/hubungkan', {
      token,
      body: { metode: 'NIK', nomor: '3172034408750004', tglLahir: '1975-08-05', hubungan: 'DIRI_SENDIRI' },
    });
    assert.equal(salahTgl.data.kode, 'PASIEN_TIDAK_DITEMUKAN');
    const ok = await api('POST', '/akun/pasien/hubungkan', {
      token,
      body: { metode: 'NIK', nomor: '3172034408750004', tglLahir: '1975-08-04', hubungan: 'DIRI_SENDIRI' },
    });
    assert.equal(ok.status, 201, JSON.stringify(ok.data));
    assert.equal(ok.data.statusVerifikasi, 'TERVERIFIKASI');
    assert.equal(ok.data.noRm, '098812');
    const dua = await api('POST', '/akun/pasien/hubungkan', {
      token,
      body: { metode: 'NO_RM', nomor: '098812', tglLahir: '1975-08-04', hubungan: 'DIRI_SENDIRI' },
    });
    assert.equal(dua.data.kode, 'SUDAH_TERHUBUNG');
    assert.equal((await api('GET', '/akun/saya', { token })).data.nama, 'Dewi Lestari');
  });

  it('NIK dengan 2 rekam medis ditandai GANDA', async () => {
    const token = await masuk('089900000003');
    const r = await api('POST', '/akun/pasien/hubungkan', {
      token,
      body: { metode: 'NIK', nomor: '3172084203550009', tglLahir: '1955-03-02', hubungan: 'ORANG_TUA' },
    });
    assert.equal(r.status, 201, JSON.stringify(r.data));
    assert.equal(r.data.statusVerifikasi, 'GANDA');
  });

  it('pasien baru: NIK yang sudah ada di SIMRS diarahkan ke "hubungkan"', async () => {
    const token = await masuk('089900000004');
    const r = await api('POST', '/akun/pasien/baru', {
      token,
      body: { nama: 'Coba', nik: '3172034408750004', tglLahir: '1975-08-04', jenisKelamin: 'P', alamat: 'Jakarta Utara', hubungan: 'DIRI_SENDIRI' },
    });
    assert.equal(r.data.kode, 'PASIEN_SUDAH_ADA');
    const v = await api('POST', '/akun/pasien/baru', { token, body: { nama: 'X', nik: '123', tglLahir: '2000-01-01' } });
    assert.equal(v.status, 400);
    assert.equal(v.data.kode, 'VALIDASI');
  });
});

describe('booking poli', () => {
  let tokenBudi: string;
  let budi: any;
  let kodePertama: string;

  before(async () => {
    tokenBudi = await masuk('081200000001');
    budi = await pasienDiri(tokenBudi);
  });

  it('BPJS dengan rujukan aktif berhasil, data antrean lengkap, notifikasi terkirim', async () => {
    const sesi = await cariSesi('PD', 'BPJS', (s) => s.jenisKlinik === 'REGULER');
    const r = await api('POST', '/booking/poli', {
      token: tokenBudi,
      header: { 'X-Sumber': 'APP' },
      body: { pasienId: budi.id, sesiId: sesi.sesiId, penjamin: 'BPJS', noRujukan: '0118B0001126P000101', keluhan: 'Kontrol gula' },
    });
    assert.equal(r.status, 201, JSON.stringify(r.data));
    assert.equal(r.data.status, 'TERJADWAL');
    assert.match(r.data.kodeBooking, /^FC-[A-Z2-9]{6}$/);
    assert.match(r.data.nomorAntrean, /^PD[A-Z]-\d{3}$/);
    assert.equal(r.data.penjamin.jenis, 'BPJS');
    assert.ok(r.data.bisaBatal);
    kodePertama = r.data.kodeBooking;

    const notif = await api('GET', '/notifikasi', { token: tokenBudi });
    assert.ok(notif.data.item.some((n: any) => n.templateKode === 'BOOKING_BERHASIL'));

    const lagi = await api('POST', '/booking/poli', {
      token: tokenBudi,
      body: { pasienId: budi.id, sesiId: sesi.sesiId, penjamin: 'BPJS', noRujukan: '0118B0001126P000101' },
    });
    assert.equal(lagi.data.kode, 'SUDAH_TERDAFTAR');
  });

  it('rujukan ke poli lain & tanpa rujukan ditolak', async () => {
    const sesi = await cariSesi('PD', 'BPJS');
    const beda = await api('POST', '/booking/poli', {
      token: tokenBudi,
      body: { pasienId: budi.id, sesiId: sesi.sesiId, penjamin: 'BPJS', noRujukan: '0118B0000826P000077' },
    });
    assert.equal(beda.data.kode, 'RUJUKAN_BEDA_POLI');
    const tanpa = await api('POST', '/booking/poli', { token: tokenBudi, body: { pasienId: budi.id, sesiId: sesi.sesiId, penjamin: 'BPJS' } });
    assert.equal(tanpa.data.kode, 'RUJUKAN_WAJIB');
  });

  it('peserta BPJS tidak aktif ditolak dengan saran daftar umum', async () => {
    const token = await masuk('081200000003');
    const agus = await pasienDiri(token);
    const sesi = await cariSesi('PD', 'UMUM');
    const bpjs = await api('POST', '/booking/poli', {
      token,
      body: { pasienId: agus.id, sesiId: sesi.sesiId, penjamin: 'BPJS', noRujukan: 'APA-SAJA' },
    });
    assert.equal(bpjs.data.kode, 'BPJS_TIDAK_AKTIF');
    assert.equal(bpjs.data.detail.saran, 'UMUM');
    const umum = await api('POST', '/booking/poli', { token, body: { pasienId: agus.id, sesiId: sesi.sesiId, penjamin: 'UMUM' } });
    assert.equal(umum.status, 201, JSON.stringify(umum.data));
  });

  it('Poli Eksekutif tidak menerima BPJS', async () => {
    const besok = new Date(Date.now() + 7 * 3600_000 + 86_400_000).toISOString().slice(0, 10);
    const r = await api('GET', `/jadwal/ketersediaan?poli=AN&penjamin=BPJS&dari=${besok}`);
    const eks = r.data.sesi.find((s: any) => s.jenisKlinik === 'EKSEKUTIF' && s.status === 'BUKA');
    assert.ok(eks, 'ada sesi eksekutif');
    assert.equal(eks.bisaDipesan, false);
    assert.equal(eks.alasan, 'Khusus pasien umum/asuransi');
  });

  it('batal mengembalikan kuota & mencatat task ID 99', async () => {
    const sebelum = await api('GET', `/booking/${kodePertama}`, { token: tokenBudi });
    const sesiAwal = await cariSesi('PD', 'BPJS', (s) => s.tanggal === sebelum.data.tanggal && s.dokter.id === sebelum.data.layanan.dokter.id);
    const batal = await api('POST', `/booking/${kodePertama}/batal`, { token: tokenBudi, body: { alasan: 'Ada keperluan keluarga' } });
    assert.equal(batal.status, 200, JSON.stringify(batal.data));
    assert.equal(batal.data.status, 'DIBATALKAN');
    assert.equal(batal.data.riwayat.at(-1).taskIdBpjs, 99);
    const sesiSetelah = await cariSesi('PD', 'BPJS', (s) => s.sesiId === sesiAwal.sesiId);
    assert.equal(sesiSetelah.sisa, sesiAwal.sisa + 1);
    const lagi = await api('POST', `/booking/${kodePertama}/batal`, { token: tokenBudi, body: { alasan: 'lagi' } });
    assert.equal(lagi.data.kode, 'TIDAK_BISA_BATAL');
  });

  it('ubah jadwal: booking lama batal, booking baru tertaut', async () => {
    const s1 = await cariSesi('PD', 'BPJS');
    const b = await api('POST', '/booking/poli', {
      token: tokenBudi,
      body: { pasienId: budi.id, sesiId: s1.sesiId, penjamin: 'BPJS', noRujukan: '0118B0001126P000101' },
    });
    assert.equal(b.status, 201, JSON.stringify(b.data));
    const s2 = await cariSesi('PD', 'BPJS', (s) => s.tanggal !== s1.tanggal);
    const u = await api('POST', `/booking/${b.data.kodeBooking}/ubah-jadwal`, { token: tokenBudi, body: { sesiId: s2.sesiId } });
    assert.equal(u.status, 200, JSON.stringify(u.data));
    assert.notEqual(u.data.kodeBooking, b.data.kodeBooking);
    assert.equal(u.data.jumlahUbah, 1);
    assert.equal(u.data.tanggal, s2.tanggal);
    const lama = await api('GET', `/booking/${b.data.kodeBooking}`, { token: tokenBudi });
    assert.equal(lama.data.status, 'DIBATALKAN');
  });

  it('akses booking orang lain ditolak', async () => {
    const tokenLain = await masuk('081200000005');
    const r = await api('GET', `/booking/${kodePertama}`, { token: tokenLain });
    assert.equal(r.status, 403);
  });

  it('maksimal 3 booking aktif per pasien', async () => {
    const token = await masuk('081200000006');
    const rizky = await pasienDiri(token);
    for (const poli of ['PD', 'JT', 'SR']) {
      const s = await cariSesi(poli, 'UMUM');
      const r = await api('POST', '/booking/poli', { token, body: { pasienId: rizky.id, sesiId: s.sesiId, penjamin: 'UMUM' } });
      assert.equal(r.status, 201, `${poli}: ${JSON.stringify(r.data)}`);
    }
    const s = await cariSesi('MT', 'UMUM');
    const r = await api('POST', '/booking/poli', { token, body: { pasienId: rizky.id, sesiId: s.sesiId, penjamin: 'UMUM' } });
    assert.equal(r.data.kode, 'BATAS_BOOKING');
  });
});

describe('rebutan kuota', () => {
  it('pemesanan serentak tidak pernah melebihi kuota online', async () => {
    const JUMLAH = 10;
    // Sesi umum dengan sisa kuota online kecil supaya pasti ada yang ditolak.
    const sesi = await cariSesi('BD', 'UMUM', (s) => s.sisa > 0 && s.sisa < JUMLAH);
    assert.ok(sesi, 'ada sesi dengan sisa kuota kecil');

    const peserta = [];
    for (let i = 0; i < JUMLAH; i++) {
      const token = await masuk(`0899100000${String(i).padStart(2, '0')}`);
      const p = await api('POST', '/akun/pasien/baru', {
        token,
        body: {
          nama: `Pasien Uji ${i}`,
          nik: `31729900000000${String(i).padStart(2, '0')}`,
          tglLahir: '1990-01-01',
          jenisKelamin: 'L',
          alamat: 'Alamat uji, Jakarta Utara',
          hubungan: 'DIRI_SENDIRI',
        },
      });
      assert.equal(p.status, 201, JSON.stringify(p.data));
      peserta.push({ token, pasienId: p.data.id });
    }

    const hasil = await Promise.all(
      peserta.map((x) => api('POST', '/booking/poli', { token: x.token, body: { pasienId: x.pasienId, sesiId: sesi.sesiId, penjamin: 'UMUM' } })),
    );
    const berhasil = hasil.filter((h) => h.status === 201);
    const ditolak = hasil.filter((h) => h.status !== 201);
    assert.equal(berhasil.length, sesi.sisa, `berhasil ${berhasil.length}, sisa kuota ${sesi.sisa}`);
    assert.ok(ditolak.every((h) => h.data.kode === 'KUOTA_PENUH'), JSON.stringify(ditolak.map((h) => h.data.kode)));
    const nomor = berhasil.map((h) => h.data.urutan).sort((a, b) => a - b);
    assert.equal(new Set(nomor).size, nomor.length, 'nomor antrean tidak boleh kembar');

    const setelah = await cariSesi('BD', 'UMUM', (s) => s.sesiId === sesi.sesiId);
    assert.equal(setelah, undefined, 'sesi tidak lagi bisa dipesan online');
  });
});
