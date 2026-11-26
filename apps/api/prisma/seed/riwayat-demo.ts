/**
 * DATA DEMO (fiktif): riwayat kunjungan poli 30 hari terakhir untuk halaman Laporan (T6).
 * Pasien, jam, ulasan, dan log BPJS di sini dibangkitkan dengan angka acak berbenih tetap,
 * jadi hasilnya sama setiap kali seed dijalankan. Tidak ada data pasien asli.
 */
import { randomUUID } from 'node:crypto';
import type { Prisma, PrismaClient } from '../../src/generated/prisma/client';
import { generateSesiPraktik } from '../../src/jadwal/generator';
import { hariIniRs, tambahHari, waktuRs } from '../../src/common/waktu';

const HARI = 30;

/** Jumlah kunjungan per hari menurut hari dalam minggu (0 = Minggu, poli tutup). */
const PER_HARI = [0, 340, 296, 296, 296, 296, 168];
/** Bobot poli, kira-kira mengikuti pola kunjungan rumah sakit umum. */
const BOBOT_POLI: Record<string, number> = { PD: 24, AN: 17, OG: 14, SR: 10, JT: 9, BD: 8, MT: 7, TH: 5 };
const BOBOT_LAIN = 1.2;

const NAMA_DEPAN = ['Agus', 'Ani', 'Bambang', 'Citra', 'Dedi', 'Dewi', 'Eko', 'Fitri', 'Gita', 'Hadi', 'Indah', 'Joko', 'Kartika', 'Lina', 'Made', 'Nanda', 'Oki', 'Putri', 'Rina', 'Sari', 'Taufik', 'Umi', 'Wahyu', 'Yanti', 'Zainal', 'Arif', 'Bayu', 'Dian', 'Rudi', 'Novi'];
const NAMA_BELAKANG = ['Saputra', 'Lestari', 'Wibowo', 'Rahayu', 'Hidayat', 'Pratama', 'Kurniawan', 'Wulandari', 'Setiawan', 'Permata', 'Nugroho', 'Anggraini', 'Susanto', 'Maharani', 'Siregar', 'Nasution', 'Halim', 'Gunawan'];
const KOMENTAR_BAIK = [
  'Datang sesuai perkiraan jam, tidak lama menunggu.',
  'Daftar dari HP, check-in di kiosk cepat sekali.',
  'Perawatnya ramah, nomor antrean jelas di layar.',
  'Pengingat WA sehari sebelumnya sangat membantu.',
  'Tidak perlu antre di loket lagi, terima kasih.',
];
const KOMENTAR_KURANG = ['Dokter datang agak terlambat.', 'Ruang tunggu penuh siang hari.', 'Parkir sulit di jam sibuk.'];

function acakBerbenih(benih: number) {
  let s = benih;
  return () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
}

export async function isiRiwayatDemo(prisma: PrismaClient) {
  const acak = acakBerbenih(20261125);
  const pilih = <T>(x: T[]) => x[Math.floor(acak() * x.length)];
  const hariIni = hariIniRs();
  const mulai = tambahHari(hariIni, -HARI);

  // 1. Sesi praktik 30 hari ke belakang, semuanya sudah selesai.
  await generateSesiPraktik(prisma, { mulai, jumlahHari: HARI });
  await prisma.sesiPraktik.updateMany({ where: { tanggal: { gte: mulai, lt: hariIni }, status: 'BUKA' }, data: { status: 'SELESAI' } });
  const sesi = await prisma.sesiPraktik.findMany({
    where: { tanggal: { gte: mulai, lt: hariIni }, status: 'SELESAI' },
    include: { jadwal: { include: { poli: true } } },
    orderBy: [{ tanggal: 'asc' }, { jamMulai: 'asc' }],
  });

  // 2. Pasien fiktif (tanpa akun, jadi tidak muncul di aplikasi pasien demo).
  const pasien = Array.from({ length: 900 }, (_, i) => ({
    id: randomUUID(),
    noRm: String(900000 + i),
    nama: `${pilih(NAMA_DEPAN)} ${pilih(NAMA_BELAKANG)}`,
    tglLahir: new Date(Date.UTC(1950 + Math.floor(acak() * 55), Math.floor(acak() * 12), 1 + Math.floor(acak() * 27))),
    jenisKelamin: acak() < 0.52 ? ('P' as const) : ('L' as const),
    statusVerifikasi: 'TERVERIFIKASI' as const,
    catatan: 'DATA DEMO (fiktif) untuk laporan',
  }));
  await prisma.pasien.createMany({ data: pasien });

  const penjamin = await prisma.penjamin.findMany();
  const satu = (jenis: string) => penjamin.filter((p) => p.jenis === jenis);
  const pilihPenjamin = () => {
    const r = acak();
    const jenis = r < 0.61 ? 'BPJS' : r < 0.855 ? 'UMUM' : r < 0.948 ? 'ASURANSI' : 'PERUSAHAAN';
    return pilih(satu(jenis).length ? satu(jenis) : satu('UMUM'));
  };
  const pilihSumber = () => {
    const r = acak();
    return r < 0.37 ? ('APP' as const) : r < 0.58 ? ('WEB' as const) : ('LOKET' as const);
  };

  const booking: Prisma.BookingCreateManyInput[] = [];
  const loket: Prisma.AntreanLoketCreateManyInput[] = [];
  const survei: Prisma.SurveiCreateManyInput[] = [];
  const log: Prisma.LogIntegrasiCreateManyInput[] = [];

  for (let d = 0; d < HARI; d++) {
    const tgl = tambahHari(mulai, d);
    const dasar = PER_HARI[tgl.getUTCDay()];
    const total = dasar ? Math.round(dasar * (0.93 + acak() * 0.14) + d * 0.9) : 0;
    const sesiHari = sesi.filter((s) => s.tanggal.getTime() === tgl.getTime());
    if (!total || !sesiHari.length) continue;
    const perPoli = new Map<string, number>();
    for (const s of sesiHari) perPoli.set(s.jadwal.poli.kode, (perPoli.get(s.jadwal.poli.kode) ?? 0) + 1);
    const bobot = sesiHari.map((s) => (BOBOT_POLI[s.jadwal.poli.kode] ?? BOBOT_LAIN) / perPoli.get(s.jadwal.poli.kode)!);
    const jumlahBobot = bobot.reduce((a, b) => a + b, 0);
    let urutLoket = 0;

    sesiHari.forEach((s, i) => {
      const n = Math.max(1, Math.round((total * bobot[i]) / jumlahBobot));
      const kode = s.jadwal.poli.kode;
      for (let u = 1; u <= n; u++) {
        const id = randomUUID();
        const estimasi = new Date(waktuRs(tgl, s.jamMulai).getTime() + (u - 1) * 9 * 60_000);
        const tidakHadir = acak() < 0.071;
        const sumber = pilihSumber();
        const pj = pilihPenjamin();
        const checkIn = new Date(estimasi.getTime() - (10 + acak() * 45) * 60_000);
        const tunggu = 6 + acak() * 22 + (kode === 'PD' ? 4 : 0);
        const dipanggil = new Date(Math.max(checkIn.getTime() + tunggu * 60_000, estimasi.getTime() - 5 * 60_000));
        const selesai = new Date(dipanggil.getTime() + (7 + acak() * 9) * 60_000);
        booking.push({
          id,
          kodeBooking: `H${tgl.toISOString().slice(2, 10).replace(/-/g, '')}${kode}${String(u).padStart(3, '0')}${i}`,
          pasienId: pilih(pasien).id,
          jenis: 'POLI',
          sesiPraktikId: s.id,
          tanggal: tgl,
          penjaminId: pj.id,
          kuotaJkn: pj.jenis === 'BPJS',
          nomorAntrean: `${kode}-${String(u).padStart(3, '0')}`,
          urutan: u,
          urutanPanggil: u * 10,
          estimasiDilayani: estimasi,
          status: tidakHadir ? 'TIDAK_HADIR' : 'SELESAI',
          sumber,
          checkInPada: tidakHadir ? null : checkIn,
          dipanggilPada: tidakHadir ? null : dipanggil,
          mulaiLayanPada: tidakHadir ? null : new Date(dipanggil.getTime() + 60_000),
          selesaiPada: tidakHadir ? null : selesai,
          dibuatPada: new Date(estimasi.getTime() - (sumber === 'LOKET' ? 1 : 24 + acak() * 72) * 3_600_000),
        });
        if (!tidakHadir && sumber === 'LOKET') {
          urutLoket++;
          const antre = 8 + acak() * 30;
          loket.push({
            tanggal: tgl,
            nomor: `A-${String(urutLoket).padStart(3, '0')}`,
            urutan: urutLoket,
            keperluan: 'Pendaftaran poli',
            bookingId: id,
            loket: `Loket ${1 + (urutLoket % 4)}`,
            status: 'SELESAI',
            dibuatPada: new Date(checkIn.getTime() - (antre + 4) * 60_000),
            dipanggilPada: new Date(checkIn.getTime() - 4 * 60_000),
            selesaiPada: checkIn,
          });
        }
        if (!tidakHadir && acak() < 0.155) {
          const r = acak();
          const nilai = r < 0.61 ? 5 : r < 0.87 ? 4 : r < 0.955 ? 3 : r < 0.985 ? 2 : 1;
          survei.push({
            bookingId: id,
            nilai,
            komentar: acak() < 0.3 ? (nilai >= 4 ? pilih(KOMENTAR_BAIK) : pilih(KOMENTAR_KURANG)) : null,
            dibuatPada: new Date(selesai.getTime() + (20 + acak() * 300) * 60_000),
          });
        }
        if (pj.jenis === 'BPJS') {
          const panggilan: [string, Date, number | null][] = tidakHadir
            ? [['antrean/add', new Date(estimasi.getTime() - 86_400_000), null]]
            : [
                ['antrean/add', new Date(estimasi.getTime() - 86_400_000), null],
                ['antrean/updatewaktu', checkIn, 3],
                ['antrean/updatewaktu', dipanggil, 4],
                ['antrean/updatewaktu', selesai, 5],
              ];
          for (const [operasi, waktu, taskId] of panggilan) {
            const gagal = acak() < 0.028;
            log.push({
              adapter: 'ANTREAN_BPJS',
              operasi,
              mode: 'SIMULASI',
              request: taskId ? { taskId, waktu: waktu.getTime() } : { nomorAntrean: `${kode}-${String(u).padStart(3, '0')}` },
              response: gagal ? undefined : { metadata: { code: 200, message: 'Ok.' } },
              status: gagal ? 'GAGAL' : 'BERHASIL',
              pesanGalat: gagal ? 'HTTP 503 · timeout' : null,
              durasiMs: Math.round(140 + acak() * 260),
              bookingId: id,
              waktu,
            });
          }
        }
      }
    });
  }

  const potong = async <T>(data: T[], simpan: (bagian: T[]) => Promise<unknown>) => {
    for (let i = 0; i < data.length; i += 2000) await simpan(data.slice(i, i + 2000));
  };
  await potong(booking, (x) => prisma.booking.createMany({ data: x }));
  await potong(loket, (x) => prisma.antreanLoket.createMany({ data: x }));
  await potong(survei, (x) => prisma.survei.createMany({ data: x }));
  await potong(log, (x) => prisma.logIntegrasi.createMany({ data: x }));
  return booking.length;
}
