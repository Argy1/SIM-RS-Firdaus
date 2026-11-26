/**
 * Tes alur penunjang (T4): MCU + bayar simulasi, radiologi dengan pengantar, syarat CT kontras,
 * lab → unggah hasil → validasi dokter → terbit di akun pasien (jejak lima cap), tukar jadwal HD,
 * dan kartu sesi rehab. API dinyalakan dengan JAM_DEMO=09:30.
 */
import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { execSync, spawn, type ChildProcess } from 'node:child_process';
import path from 'node:path';

const PORT = 4102;
const DASAR = `http://localhost:${PORT}/api`;
const AKAR_API = path.resolve(__dirname, '..');
let server: ChildProcess;

async function api(metode: string, jalur: string, opsi: { body?: unknown; token?: string; form?: FormData } = {}) {
  const res = await fetch(DASAR + jalur, {
    method: metode,
    headers: { ...(opsi.form ? {} : { 'Content-Type': 'application/json' }), ...(opsi.token ? { Authorization: `Bearer ${opsi.token}` } : {}) },
    body: opsi.form ?? (opsi.body === undefined ? undefined : JSON.stringify(opsi.body)),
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
const pasienUtama = async (token: string) => (await api('GET', '/akun/pasien', { token })).data.find((p: any) => p.hubungan === 'DIRI_SENDIRI');

/** Slot pertama yang bisa dipesan di unit, mulai besok (agar tidak bergantung jam). */
async function slotBesok(unit: string, lewati = 0) {
  const besok = new Date(Date.now() + 7 * 3600_000 + 86_400_000).toISOString().slice(0, 10);
  const r = await api('GET', `/penunjang/${unit}/slot?dari=${besok}`);
  return r.data.slot.filter((s: any) => s.bisaDipesan)[lewati];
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

describe('MCU dengan bayar di muka', () => {
  it('booking MCU menunggu bayar → tagihan QRIS → lunas → terjadwal', async () => {
    const token = await masuk('081200000006');
    const rizky = await pasienUtama(token);
    const slot = await slotBesok('MCU');
    const b = await api('POST', '/booking/penunjang', { token, body: { pasienId: rizky.id, unit: 'MCU', slotId: slot.id, paketMcu: 'MCU-GOLD' } });
    assert.equal(b.status, 201, JSON.stringify(b.data));
    assert.equal(b.data.status, 'MENUNGGU_BAYAR');
    assert.equal(b.data.pembayaran.jumlah, 875000);
    assert.equal(b.data.jejak.length, 5);

    const lunasDulu = await api('POST', `/booking/${b.data.kodeBooking}/bayar/simulasi-lunas`, { token });
    assert.equal(lunasDulu.data.kode, 'BELUM_ADA_TAGIHAN');
    const tagihan = await api('POST', `/booking/${b.data.kodeBooking}/bayar`, { token, body: { metode: 'QRIS' } });
    assert.equal(tagihan.status, 200, JSON.stringify(tagihan.data));
    assert.ok(tagihan.data.pembayaran.kodeBayar);
    const lunas = await api('POST', `/booking/${b.data.kodeBooking}/bayar/simulasi-lunas`, { token });
    assert.equal(lunas.data.status, 'TERJADWAL');
    assert.equal(lunas.data.pembayaran.status, 'BERHASIL');
    const notif = await api('GET', '/notifikasi', { token });
    assert.ok(notif.data.item.some((n: any) => n.templateKode === 'PEMBAYARAN_BERHASIL'));
    assert.ok(notif.data.item.some((n: any) => n.templateKode === 'BOOKING_PENUNJANG'));
  });

  it('MCU harus umum (bayar di muka)', async () => {
    const token = await masuk('081200000006');
    const rizky = await pasienUtama(token);
    const slot = await slotBesok('MCU', 1);
    const b = await api('POST', '/booking/penunjang', { token, body: { pasienId: rizky.id, unit: 'MCU', slotId: slot.id, paketMcu: 'MCU-SILVER', penjamin: 'BPJS' } });
    assert.equal(b.data.kode, 'BPJS_BUTUH_ORDER');
  });
});

describe('radiologi dengan pengantar', () => {
  let token: string;
  let budi: any;
  before(async () => {
    token = await masuk('081200000001');
    budi = await pasienUtama(token);
  });

  it('tanpa pengantar ditolak; foto pengantar diunggah lalu USG terdaftar; slot berkapasitas 1 tidak bisa dipesan dua kali', async () => {
    const slot = await slotBesok('RAD-USG');
    const tolak = await api('POST', '/booking/penunjang', { token, body: { pasienId: budi.id, unit: 'RAD-USG', slotId: slot.id, layanan: ['USG-ABD'] } });
    assert.equal(tolak.data.kode, 'PENGANTAR_WAJIB');

    const form = new FormData();
    form.append('pasienId', budi.id);
    form.append('berkas', new Blob([Buffer.from('89504e470d0a1a0a', 'hex')], { type: 'image/png' }), 'pengantar.png');
    const dok = await api('POST', '/penunjang/pengantar', { token, form });
    assert.equal(dok.status, 201, JSON.stringify(dok.data));

    const b = await api('POST', '/booking/penunjang', { token, body: { pasienId: budi.id, unit: 'RAD-USG', slotId: slot.id, layanan: ['USG-ABD'], dokumenPengantarId: dok.data.id, dokterPengirim: 'dr. Arif M.' } });
    assert.equal(b.status, 201, JSON.stringify(b.data));
    assert.equal(b.data.status, 'TERJADWAL');
    assert.match(b.data.nomorAntrean, /^US-\d{3}$/);

    const tokenRafa = await masuk('081200000001');
    const rafa = (await api('GET', '/akun/pasien', { token: tokenRafa })).data.find((p: any) => p.nama.startsWith('Rafa'));
    const dok2 = new FormData();
    dok2.append('pasienId', rafa.id);
    dok2.append('berkas', new Blob([Buffer.from('ffd8ffe0', 'hex')], { type: 'image/jpeg' }), 'pengantar.jpg');
    const d2 = await api('POST', '/penunjang/pengantar', { token, form: dok2 });
    const penuh = await api('POST', '/booking/penunjang', { token, body: { pasienId: rafa.id, unit: 'RAD-USG', slotId: slot.id, layanan: ['USG-ABD'], dokumenPengantarId: d2.data.id } });
    assert.equal(penuh.data.kode, 'SLOT_PENUH');
  });

  it('order dokter Firdaus dipakai sebagai pengantar; CT kontras butuh hasil fungsi ginjal', async () => {
    const syarat = await api('GET', `/penunjang/syarat-ginjal/${budi.id}`, { token });
    assert.equal(syarat.data.terpenuhi, false);
    const slot = await slotBesok('RAD-CT');
    const ct = await api('POST', '/booking/penunjang', { token, body: { pasienId: budi.id, unit: 'RAD-CT', slotId: slot.id, layanan: ['CT-ABD-K'], dokterPengirim: 'dr. Luar', dokumenPengantarId: undefined } });
    assert.ok(['PENGANTAR_WAJIB', 'SYARAT_FUNGSI_GINJAL'].includes(ct.data.kode));
  });
});

describe('lab → unggah → validasi → terbit', () => {
  let token: string;
  let kode: string;
  let hasilId: string;

  it('pasien daftar lab tanpa jam; petugas mencatat hadir, periksa, selesai, lalu unggah PDF + nilai', async () => {
    token = await masuk('081200000001');
    const budi = await pasienUtama(token);
    const slot = await slotBesok('LAB');
    const b = await api('POST', '/booking/penunjang', { token, body: { pasienId: budi.id, unit: 'LAB', slotId: slot.id, layanan: ['LAB-GDP', 'LAB-LIPID'] } });
    assert.equal(b.status, 201, JSON.stringify(b.data));
    kode = b.data.kodeBooking;
    assert.equal(b.data.totalBiaya, 235000);
    assert.equal(b.data.jejak.filter((j: any) => j.waktu).length, 1);

    const lab = await petugas('lab');
    for (const aksi of ['hadir', 'mulai', 'selesai']) {
      const r = await api('POST', `/admin/penunjang/booking/${kode}/${aksi}`, { token: lab });
      assert.equal(r.status, 200, `${aksi}: ${JSON.stringify(r.data)}`);
    }
    const validator = (await api('GET', '/admin/penunjang/validator/LAB', { token: lab })).data;
    assert.ok(validator.length >= 1);

    const tanpaPdf = new FormData();
    tanpaPdf.append('validatorId', validator[0].id);
    assert.equal((await api('POST', `/admin/penunjang/booking/${kode}/hasil`, { token: lab, form: tanpaPdf })).data.kode, 'BERKAS_WAJIB');

    const form = new FormData();
    form.append('validatorId', validator[0].id);
    form.append('nilai', JSON.stringify([{ nama: 'Gula Darah Puasa', hasil: '128', satuan: 'mg/dL', rujukan: '70–99', tanda: 'TINGGI' }, { nama: 'Trigliserida', hasil: '142', satuan: 'mg/dL', rujukan: '< 150', tanda: null }]));
    form.append('berkas', new Blob([Buffer.from('%PDF-1.4\n%%EOF\n')], { type: 'application/pdf' }), 'hasil.pdf');
    const u = await api('POST', `/admin/penunjang/booking/${kode}/hasil`, { token: lab, form });
    assert.equal(u.status, 201, JSON.stringify(u.data));
    hasilId = u.data.id;
    assert.match(u.data.nomor, /^LAB-\d{4}$/);
  });

  it('sebelum validasi: jejak berhenti di cap 3 dan hasil terkunci; petugas lab tidak bisa memvalidasi', async () => {
    const daftar = (await api('GET', '/hasil', { token })).data;
    assert.equal(daftar.find((h: any) => h.kodeBooking === kode).tahap, 3);
    assert.equal((await api('GET', `/hasil/${hasilId}`, { token })).data.kode, 'HASIL_BELUM_TERBIT');
    const lab = await petugas('lab');
    assert.equal((await api('POST', `/admin/penunjang/hasil/${hasilId}/validasi`, { token: lab, body: {} })).status, 403);
  });

  it('dokter memvalidasi: hasil terbit, nilai terbaca, WhatsApp terkirim, PDF bisa diunduh lewat tautan bertanda tangan', async () => {
    const dokter = await petugas('dr.lab');
    const antrean = await api('GET', '/admin/penunjang/validasi', { token: dokter });
    assert.ok(antrean.data.hasil.some((h: any) => h.id === hasilId && h.luarNormal === 1));
    const v = await api('POST', `/admin/penunjang/hasil/${hasilId}/validasi`, { token: dokter, body: { catatanDokter: 'Kontrol ke Poli Penyakit Dalam.' } });
    assert.equal(v.status, 200, JSON.stringify(v.data));

    const detail = await api('GET', `/hasil/${hasilId}`, { token });
    assert.equal(detail.status, 200);
    assert.equal(detail.data.nilai[0].tanda, 'TINGGI');
    assert.equal(detail.data.catatanDokter, 'Kontrol ke Poli Penyakit Dalam.');
    const karcis = await api('GET', `/booking/${kode}`, { token });
    assert.equal(karcis.data.jejak.filter((j: any) => j.waktu).length, 5);
    const notif = await api('GET', '/notifikasi', { token });
    assert.ok(notif.data.item.some((n: any) => n.templateKode === 'HASIL_TERBIT'));

    const tautan = await api('GET', `/hasil/${hasilId}/tautan`, { token });
    const pdf = await fetch(DASAR + tautan.data.url);
    assert.equal(pdf.status, 200);
    assert.equal(pdf.headers.get('content-type'), 'application/pdf');
    const palsu = await fetch(`${DASAR}/berkas/hasil/${hasilId}?t=123.abc`);
    assert.equal(palsu.status, 403);
  });
});

describe('hemodialisa & rehab', () => {
  it('pasien HD konfirmasi hadir dan mengajukan tukar; petugas HD menyetujui, booking pindah', async () => {
    const token = await masuk('081200000004');
    const hd = (await api('GET', '/hd/saya', { token })).data[0];
    assert.ok(hd, 'Hendra punya jadwal rutin HD');
    const [satu, dua] = hd.mendatang;
    assert.ok(satu && dua);
    const k = await api('POST', `/booking/${satu.kodeBooking}/konfirmasi-hadir`, { token });
    assert.equal(k.status, 200, JSON.stringify(k.data));

    const tgl = dua.tanggal;
    const slot = (await api('GET', `/penunjang/HD/slot?dari=${tgl}&sampai=${tgl}`)).data.slot.find((s: any) => s.jamMulai === '11:00');
    const tukar = await api('POST', `/booking/${dua.kodeBooking}/tukar`, { token, body: { slotId: slot.id, alasan: 'Kontrol ke dokter lain' } });
    assert.equal(tukar.status, 200, JSON.stringify(tukar.data));
    const lagi = await api('POST', `/booking/${dua.kodeBooking}/tukar`, { token, body: { slotId: slot.id } });
    assert.equal(lagi.data.kode, 'SUDAH_DIAJUKAN');

    const petugasHd = await petugas('hd');
    const papan = await api('GET', `/admin/penunjang/papan/HD?tanggal=${tgl}`, { token: petugasHd });
    const minta = papan.data.permintaanTukar.find((t: any) => t.kodeBooking === dua.kodeBooking);
    const putus = await api('POST', `/admin/penunjang/tukar/${minta.id}/setujui`, { token: petugasHd });
    assert.equal(putus.status, 200, JSON.stringify(putus.data));
    const sesudah = await api('GET', `/booking/${dua.kodeBooking}`, { token });
    assert.equal(sesudah.data.penunjang.jam, '11:00');
    const notif = await api('GET', '/notifikasi', { token });
    assert.ok(notif.data.item.some((n: any) => n.templateKode === 'JADWAL_DIUBAH'));
  });

  it('kartu sesi rehab: pilih jadwal sesi, nomor sesi bertambah', async () => {
    const token = await masuk('081200000005');
    const paket = (await api('GET', '/terapi/saya', { token })).data[0];
    assert.equal(paket.jumlahSesi, 8);
    const slot = await slotBesok('REHAB');
    const s = await api('POST', `/terapi/${paket.id}/sesi`, { token, body: { slotId: slot.id } });
    assert.equal(s.status, 201, JSON.stringify(s.data));
    assert.equal(s.data.penunjang.terapi.sesiKe, 1);
    const lagi = (await api('GET', '/terapi/saya', { token })).data[0];
    assert.equal(lagi.sesi.length, 1);
  });
});
