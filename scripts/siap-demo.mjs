// Menyiapkan data untuk presentasi: database hidup, migrasi terpasang, data demo segar,
// lalu mencetak daftar periksa. Jalankan SEBELUM `pnpm dev`, karena jam demo (JAM_DEMO)
// mulai dihitung saat API dinyalakan dan harus sejalan dengan jam saat seed dibuat.
//
// Pakai: pnpm demo:siap
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { createConnection } from 'node:net';

const jalan = (perintah, judul) => {
  process.stdout.write(`• ${judul}… `);
  const h = spawnSync(perintah, { shell: true, encoding: 'utf8' });
  if (h.status !== 0) {
    console.log('GAGAL');
    console.log((h.stdout ?? '') + (h.stderr ?? ''));
    process.exit(1);
  }
  console.log('beres');
  return h.stdout ?? '';
};

const portTerpakai = (port) =>
  new Promise((r) => {
    const s = createConnection({ port, host: '127.0.0.1' });
    s.once('connect', () => (s.destroy(), r(true)));
    s.once('error', () => r(false));
  });

console.log('\nFirdaus Care · siap demo\n');

const sibuk = [];
for (const [port, nama] of [[4000, 'API'], [3000, 'web pasien'], [3001, 'meja petugas']]) if (await portTerpakai(port)) sibuk.push(`${nama} (${port})`);
if (sibuk.length) {
  console.log(`Berhenti dulu: ${sibuk.join(', ')} masih menyala.`);
  console.log('Matikan `pnpm dev`, jalankan ulang perintah ini, lalu nyalakan `pnpm dev` lagi,');
  console.log('agar jam demo di API dan data seed sama-sama mulai pukul 09.30.\n');
  process.exit(1);
}

jalan('docker compose up -d --wait', 'Menyalakan PostgreSQL (Docker)');
jalan('pnpm --filter @firdaus/api db:deploy', 'Memasang migrasi database');
const seed = jalan('pnpm --filter @firdaus/api db:seed', 'Mengisi data demo (30 hari riwayat + antrean hari ini)');

const gladi = /Karcis gladi: (.*)/.exec(seed)?.[1];
const akunPerawat = /akun ([a-z.]+)/.exec(gladi ?? '')?.[1] ?? 'admin';
let jamDemo = '';
try {
  jamDemo = /^JAM_DEMO=(.*)$/m.exec(readFileSync('apps/api/.env', 'utf8'))?.[1]?.trim() ?? '';
} catch {}

console.log(`
Data siap. Langkah berikutnya:

  1. pnpm dev                     (API 4000 · web pasien 3000 · meja petugas 3001)
  2. Buka di laptop presentasi:
       Meja petugas   http://localhost:3001        akun ${akunPerawat} / firdaus123
       Display TV     http://localhost:3001/display/1   klik "Aktifkan suara panggilan"
       Kiosk          http://localhost:3001/kiosk
  3. HP pasien: app Android (APK rilis) atau http://localhost:3000, masuk 081200000001 (Budi).

Jam demo ${jamDemo || '(jam asli)'} · ${gladi ? `karcis gladi ${gladi}` : 'karcis gladi TIDAK dibuat (tidak ada sesi berjalan pada jam demo)'}

Daftar periksa sebelum mulai:
  [ ] Mode pesawat mati, HP & laptop di Wi-Fi yang sama (untuk app Android)
  [ ] Suara TV/laptop menyala; tombol "Aktifkan suara panggilan" sudah ditekan
  [ ] Notifikasi app Firdaus Care diizinkan di HP
  [ ] Tab admin: Antrean, Booking, Laporan, Integrasi sudah terbuka (akun manajemen/it)
  [ ] Jangan ulang seed di tengah presentasi; bila perlu ulang, ulangi dari langkah ini
`);
