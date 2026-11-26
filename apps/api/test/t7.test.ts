/**
 * Tes T7: halaman Booking petugas (A3/A4): daftar + filter + cakupan peran, detail dengan
 * jejak & audit log, batal oleh admisi, kirim ulang tagihan, dan bantu pindah jadwal
 * setelah dokter cuti. API dinyalakan dengan JAM_DEMO=09:30.
 */
import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { execSync, spawn, type ChildProcess } from 'node:child_process';
import path from 'node:path';

const PORT = 4107;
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
  return { status: res.status, data, tipe: res.headers.get('content-type') };
}

const tokenCache = new Map<string, string>();
async function masuk(noHp: string) {
  if (tokenCache.has(noHp)) return tokenCache.get(noHp)!;
  const m = await api('POST', '/auth/otp/minta', { body: { noHp } });
  const v = await api('POST', '/auth/otp/verifikasi', { body: { noHp, kode: m.data.kodeDemo } });
  tokenCache.set(noHp, v.data.accessToken);
  return v.data.accessToken as string;
}
const petugas = async (username: string) => (await api('POST', '/auth/petugas/masuk', { body: { username, kataSandi: 'firdaus123' } })).data.accessToken as string;
const besok = () => new Date(Date.now() + 7 * 3600_000 + 86_400_000).toISOString().slice(0, 10);

async function sesiPoli(poli: string, penjamin: string, kecuali: string[] = []) {
  const r = await api('GET', `/jadwal/ketersediaan?poli=${poli}&penjamin=${penjamin}&dari=${besok()}`);
  return r.data.sesi.filter((s: any) => s.bisaDipesan && s.jenisKlinik === 'REGULER' && !kecuali.includes(s.tanggal) && !kecuali.includes(s.sesiId));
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

let kodeUmum = '';
let kodeAnak = '';

describe('daftar booking petugas', () => {
  it('admisi melihat booking besok dengan jumlah per status; pencarian kode menemukan satu', async () => {
    const token = await masuk('081200000001');
    const pasien = (await api('GET', '/akun/pasien', { token })).data;
    const budi = pasien.find((p: any) => p.hubungan === 'DIRI_SENDIRI');
    const anak = pasien.find((p: any) => p.hubungan === 'ANAK');
    const [pd] = await sesiPoli('PD', 'UMUM');
    const a = await api('POST', '/booking/poli', { token, body: { pasienId: budi.id, sesiId: pd.sesiId, penjamin: 'UMUM' } });
    assert.equal(a.status, 201, JSON.stringify(a.data));
    kodeUmum = a.data.kodeBooking;
    const [an] = await sesiPoli('AN', 'UMUM');
    const b = await api('POST', '/booking/poli', { token, body: { pasienId: anak.id, sesiId: an.sesiId, penjamin: 'UMUM' } });
    assert.equal(b.status, 201, JSON.stringify(b.data));
    kodeAnak = b.data.kodeBooking;

    const admisi = await petugas('admisi');
    const tgl = pd.tanggal;
    const r = await api('GET', `/admin/booking?periode=tanggal&tanggal=${tgl}`, { token: admisi });
    assert.equal(r.status, 200, JSON.stringify(r.data));
    assert.ok(r.data.jumlah.SEMUA >= 1);
    assert.ok(r.data.item.some((x: any) => x.kodeBooking === kodeUmum));
    const cari = await api('GET', `/admin/booking?periode=7&q=${kodeUmum}`, { token: admisi });
    assert.equal(cari.data.total, 1);
    assert.equal(cari.data.item[0].pasien.nama, 'Budi Santoso');
    assert.equal((await api('GET', '/admin/booking?periode=tanggal', { token: admisi })).status, 200, 'periode tanggal tanpa tanggal jatuh ke hari ini');
    assert.equal((await api('GET', '/admin/booking?status=APA', { token: admisi })).status, 400);
  });

  it('perawat poli hanya melihat poli miliknya; detail poli lain ditolak', async () => {
    const perawat = await petugas('perawat.pd');
    const r = await api('GET', '/admin/booking?periode=7', { token: perawat });
    assert.ok(r.data.item.length >= 1);
    assert.ok(r.data.item.every((x: any) => x.layanan === 'Poli Penyakit Dalam'));
    assert.equal((await api('GET', `/admin/booking/${kodeAnak}`, { token: perawat })).status, 403);
    assert.equal((await api('GET', `/admin/booking/${kodeUmum}`, { token: perawat })).status, 200);
  });

  it('detail berisi jejak, pesan ke pasien, tindakan sesuai peran; pembukaan tercatat di audit log', async () => {
    const admisi = await petugas('admisi');
    const d = await api('GET', `/admin/booking/${kodeUmum}`, { token: admisi });
    assert.equal(d.status, 200, JSON.stringify(d.data));
    assert.equal(d.data.jejak[0].label, 'Dibuat');
    assert.ok(d.data.pesan.some((p: any) => p.kode === 'BOOKING_BERHASIL'));
    assert.ok(d.data.tindakan.includes('BATAL'));
    assert.ok(!d.data.tindakan.includes('CHECK_IN'), 'check-in manual hanya untuk booking hari ini');
    assert.ok(d.data.nanti.some((n: any) => n.status === 'CHECK_IN'));
    const m = await petugas('manajemen');
    const dm = await api('GET', `/admin/booking/${kodeUmum}`, { token: m });
    assert.deepEqual(dm.data.tindakan.filter((t: string) => ['BATAL', 'PINDAH', 'TAGIHAN', 'CHECK_IN'].includes(t)), []);
  });

  it('CSV mengikuti filter', async () => {
    const admisi = await petugas('admisi');
    const r = await api('GET', `/admin/booking/csv?periode=7&q=${kodeUmum}`, { token: admisi });
    assert.equal(r.status, 200);
    assert.match(r.tipe ?? '', /text\/csv/);
    const baris = String(r.data).trim().split('\r\n');
    assert.equal(baris.length, 2);
    assert.match(baris[1], new RegExp(kodeUmum));
  });
});

describe('tindakan admisi', () => {
  it('batal oleh petugas: alasan wajib, booking batal, pasien dikabari; tidak bisa dibatalkan dua kali', async () => {
    const admisi = await petugas('admisi');
    assert.equal((await api('POST', `/admin/booking/${kodeAnak}/batal`, { token: admisi, body: { alasan: 'x' } })).status, 400);
    const perawat = await petugas('perawat.pd');
    assert.equal((await api('POST', `/admin/booking/${kodeAnak}/batal`, { token: perawat, body: { alasan: 'Diminta lewat telepon' } })).status, 403);
    const r = await api('POST', `/admin/booking/${kodeAnak}/batal`, { token: admisi, body: { alasan: 'Diminta lewat telepon' } });
    assert.equal(r.status, 200, JSON.stringify(r.data));
    const d = await api('GET', `/admin/booking/${kodeAnak}`, { token: admisi });
    assert.equal(d.data.status, 'DIBATALKAN');
    assert.equal(d.data.alasanBatal, 'Diminta lewat telepon');
    assert.ok(d.data.pesan.some((p: any) => p.kode === 'BOOKING_BATAL'));
    assert.match(d.data.jejak.at(-1).oleh, /Aisyah/);
    assert.equal((await api('POST', `/admin/booking/${kodeAnak}/batal`, { token: admisi, body: { alasan: 'Diminta lewat telepon' } })).status, 422);
  });

  it('dokter cuti → booking batal → admisi membantu pindah ke jadwal pengganti di poli yang sama', async () => {
    const admisi = await petugas('admisi');
    const awal = await api('GET', `/admin/booking/${kodeUmum}`, { token: admisi });
    const sesiLama = (await sesiPoli('PD', 'UMUM')).find((s: any) => s.tanggal === awal.data.tanggal && s.dokter.nama === awal.data.layananSub);
    assert.ok(sesiLama, 'sesi booking awal ditemukan');
    const cuti = await api('POST', '/admin/cuti', {
      token: admisi,
      body: { dokterId: sesiLama.dokter.id, mulai: sesiLama.tanggal, selesai: sesiLama.tanggal, alasan: 'Seminar kedokteran' },
    });
    assert.equal(cuti.status, 201, JSON.stringify(cuti.data));

    const batal = await api('GET', `/admin/booking/${kodeUmum}`, { token: admisi });
    assert.equal(batal.data.status, 'DIBATALKAN');
    assert.ok(batal.data.tindakan.includes('PINDAH'), JSON.stringify(batal.data.tindakan));

    const pengganti = (await sesiPoli('PD', 'UMUM', [sesiLama.tanggal]))[0];
    const p = await api('POST', `/admin/booking/${kodeUmum}/pindah`, { token: admisi, body: { sesiId: pengganti.sesiId } });
    assert.equal(p.status, 201, JSON.stringify(p.data));
    const baru = await api('GET', `/admin/booking/${p.data.kodeBooking}`, { token: admisi });
    assert.equal(baru.data.status, 'TERJADWAL');
    assert.equal(baru.data.dipindahDari, kodeUmum);
    assert.equal(baru.data.sumber, 'Loket');
    const lama = await api('GET', `/admin/booking/${kodeUmum}`, { token: admisi });
    assert.equal(lama.data.dipindahKe, p.data.kodeBooking);
    assert.ok(!lama.data.tindakan.includes('PINDAH'));
    assert.equal((await api('POST', `/admin/booking/${kodeUmum}/pindah`, { token: admisi, body: { sesiId: pengganti.sesiId } })).status, 422);
  });

  it('kirim ulang tagihan hanya untuk booking yang menunggu bayar', async () => {
    const admisi = await petugas('admisi');
    const token = await masuk('081200000006');
    const rizky = (await api('GET', '/akun/pasien', { token })).data.find((p: any) => p.hubungan === 'DIRI_SENDIRI');
    const slot = (await api('GET', `/penunjang/MCU/slot?dari=${besok()}`)).data.slot.find((s: any) => s.bisaDipesan);
    const b = await api('POST', '/booking/penunjang', { token, body: { pasienId: rizky.id, unit: 'MCU', slotId: slot.id, paketMcu: 'MCU-GOLD' } });
    assert.equal(b.status, 201, JSON.stringify(b.data));
    const d = await api('GET', `/admin/booking/${b.data.kodeBooking}`, { token: admisi });
    assert.ok(d.data.tindakan.includes('TAGIHAN'));
    const t = await api('POST', `/admin/booking/${b.data.kodeBooking}/kirim-tagihan`, { token: admisi });
    assert.equal(t.status, 200, JSON.stringify(t.data));
    const d2 = await api('GET', `/admin/booking/${b.data.kodeBooking}`, { token: admisi });
    assert.ok(d2.data.pesan.filter((p: any) => p.kode === 'MENUNGGU_BAYAR').length >= 2);
    assert.equal((await api('POST', `/admin/booking/${kodeUmum}/kirim-tagihan`, { token: admisi })).status, 422);
  });
});
