/**
 * Data demo "hari ini": mengisi sesi praktik hari ini dengan pasien fiktif yang
 * statusnya sesuai jam saat seed dijalankan (sudah selesai, sedang dipanggil,
 * sudah check-in, belum datang). Tujuannya agar papan antrean, TV, dan dashboard
 * terlihat hidup saat presentasi. Semua nama & nomor FIKTIF.
 */
import { buatKodeBooking, formatNomorAntrean, TASK_ID_PER_STATUS, type StatusBooking } from '@firdaus/shared';
import type { PrismaClient } from '../../src/generated/prisma/client';
import { hariIniRs, sekarang as jamSekarang, tambahHari, waktuRs } from '../../src/common/waktu';

const DEPAN = ['Ahmad', 'Siti', 'Dewi', 'Rudi', 'Yanti', 'Bambang', 'Wulan', 'Hendra', 'Ratna', 'Joko', 'Lina', 'Agus', 'Fitri', 'Dimas', 'Nur', 'Eko', 'Sri', 'Taufik', 'Maya', 'Arif', 'Indah', 'Bayu', 'Rina', 'Fajar', 'Ika', 'Yusuf', 'Desi', 'Hadi', 'Tuti', 'Rizal'];
const BELAKANG = ['Saputra', 'Lestari', 'Wijaya', 'Hidayat', 'Kurniawan', 'Rahmawati', 'Pratama', 'Susanti', 'Setiawan', 'Nugroho', 'Handayani', 'Siregar', 'Simanjuntak', 'Gunawan', 'Maharani', 'Syahputra', 'Permata', 'Harahap', 'Santoso', 'Utami'];

/** Acak deterministik per hari agar hasil seed stabil saat diulang di hari yang sama. */
function pembuatAcak(benih: number) {
  let s = benih % 2147483647;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

export async function isiDemoHariIni(prisma: PrismaClient) {
  const hariIni = hariIniRs();
  const acak = pembuatAcak(Number(hariIni.toISOString().slice(0, 10).replace(/-/g, '')));
  const pilih = <T,>(x: T[]) => x[Math.floor(acak() * x.length)];
  const sekarang = jamSekarang();

  const [sesi, penjamin] = await Promise.all([
    prisma.sesiPraktik.findMany({ where: { tanggal: hariIni, status: { in: ['BUKA', 'PENUH'] } }, include: { jadwal: { include: { poli: true } } } }),
    prisma.penjamin.findMany(),
  ]);
  const umum = penjamin.find((p) => p.kode === 'UMUM')!;
  const bpjs = penjamin.find((p) => p.kode === 'BPJS')!;
  const asuransi = penjamin.filter((p) => p.jenis === 'ASURANSI');

  // Karcis gladi: Siti (istri Budi, akun demo 081200000001) sudah terdaftar di sesi yang sedang
  // berjalan, dengan check-in sudah dibuka dan beberapa nomor di depannya. Dipakai untuk adegan
  // "Hari H" (kiosk → panggil → TV → HP berbunyi). Kode tetap agar mudah diketik di kiosk.
  const berjalan = (s: (typeof sesi)[number]) =>
    s.jadwal.jenisKlinik === 'REGULER' && waktuRs(s.tanggal, s.jamMulai) <= sekarang && waktuRs(s.tanggal, s.jamSelesai).getTime() - sekarang.getTime() >= 75 * 60_000;
  // Utamakan poli yang punya akun perawat demo agar adegan "Panggil berikutnya" bisa diperankan.
  const PERAWAT: Record<string, string> = { OG: 'perawat.og', PD: 'perawat.pd', AN: 'perawat.anak' };
  const sesiGladi = ['OG', 'PD', 'AN'].map((k) => sesi.find((s) => berjalan(s) && s.jadwal.poli.kode === k)).find(Boolean) ?? sesi.find(berjalan);
  const [siti, akunBudi] = await Promise.all([
    prisma.pasien.findUnique({ where: { noRm: '102346' } }),
    prisma.akun.findUnique({ where: { noHp: '081200000001' } }),
  ]);

  let rm = 300000;
  let jumlah = 0;
  const logIntegrasi: { adapter: string; operasi: string; mode: 'SIMULASI'; status: 'BERHASIL'; durasiMs: number; waktu: Date; request: object; bookingId: string }[] = [];

  for (const s of sesi) {
    const total = s.kuotaJkn + s.kuotaNonJkn;
    // Sisakan kuota agar pasien demo tetap bisa mendaftar langsung saat presentasi.
    let n = Math.max(0, Math.min(total - 3, Math.round(total * (0.45 + acak() * 0.3))));
    if (n === 0) continue;
    const durasi = s.jadwal.durasiRataMenit;
    const mulai = waktuRs(s.tanggal, s.jamMulai);
    const akhir = waktuRs(s.tanggal, s.jamSelesai);
    const berjalanMenit = (sekarang.getTime() - mulai.getTime()) / 60000;
    const sudahDilayani = sekarang > akhir ? n : Math.max(0, Math.floor(berjalanMenit / durasi));
    // Sesi gladi butuh antrean di belakang nomor yang sedang dipanggil.
    if (s.id === sesiGladi?.id) n = Math.max(n, Math.min(total - 3, sudahDilayani + 7));
    let jkn = 0;
    let nonJkn = 0;
    let nomorDipanggil: number | null = null;
    // Posisi Siti: 4 pasien check-in di depannya (selain yang sedang dipanggil), sehingga satu kali
    // "Panggil berikutnya" memicu pesan "3 nomor lagi". Dibatasi agar check-in-nya sudah dibuka.
    const posisiGladi =
      s.id === sesiGladi?.id && siti && akunBudi
        ? Math.min(n, sudahDilayani + 6, Math.floor((berjalanMenit + 55) / durasi) + 1)
        : 0;

    for (let i = 1; i <= n; i++) {
      const estimasi = new Date(mulai.getTime() + (i - 1) * durasi * 60_000);
      const gladi = i === posisiGladi;
      const pakaiBpjs = gladi || (s.jadwal.jenisKlinik === 'REGULER' && jkn < s.kuotaJkn && acak() < 0.62);
      const pj = pakaiBpjs ? bpjs : acak() < 0.78 || !asuransi.length ? umum : pilih(asuransi);
      if (pakaiBpjs) jkn++;
      else nonJkn++;

      // Status menurut jam sekarang.
      let status: StatusBooking = 'TERJADWAL';
      if (sekarang > akhir) status = acak() < 0.06 ? 'TIDAK_HADIR' : 'SELESAI';
      else if (i <= sudahDilayani) status = 'SELESAI';
      else if (i === sudahDilayani + 1 && berjalanMenit >= 0) status = acak() < 0.5 ? 'DILAYANI' : 'DIPANGGIL';
      else if (estimasi.getTime() - 60 * 60_000 <= sekarang.getTime() && acak() < 0.75) status = 'CHECK_IN';
      if (gladi) status = 'TERJADWAL';
      // Antrean di depan karcis gladi sudah check-in semua, supaya hitung mundur terlihat.
      else if (posisiGladi && i < posisiGladi && status === 'TERJADWAL') status = 'CHECK_IN';
      if (status === 'DIPANGGIL' || status === 'DILAYANI') nomorDipanggil = i;
      if (status === 'SELESAI' && i === sudahDilayani && sekarang <= akhir) nomorDipanggil ??= i;

      const nama = `${pilih(DEPAN)} ${pilih(BELAKANG)}`;
      const pasien = gladi ? siti! : await prisma.pasien.create({
        data: {
          noRm: String(++rm),
          nama,
          tglLahir: new Date(Date.UTC(1950 + Math.floor(acak() * 60), Math.floor(acak() * 12), 1 + Math.floor(acak() * 27))),
          jenisKelamin: acak() < 0.5 ? 'L' : 'P',
          alamat: 'Jakarta Utara (data demo)',
          // Nomor fiktif berpola 0899 0000 xxxx: pesan pengingat hanya masuk ke WA demo, tidak pernah dikirim.
          noHp: `08990000${String(rm).slice(-4)}`,
          statusVerifikasi: 'TERVERIFIKASI',
          catatan: 'Pasien demo hari ini (fiktif)',
        },
      });

      const dibuat = tambahHari(estimasi, -1 - Math.floor(acak() * 5));
      const t: Partial<Record<StatusBooking, Date>> = { TERJADWAL: dibuat };
      const sudah = (x: StatusBooking) => ['CHECK_IN', 'DIPANGGIL', 'DILAYANI', 'SELESAI', 'TIDAK_HADIR'].indexOf(status) >= ['CHECK_IN', 'DIPANGGIL', 'DILAYANI', 'SELESAI'].indexOf(x);
      const batas = (d: Date) => new Date(Math.min(d.getTime(), sekarang.getTime() - 60_000));
      if (status !== 'TERJADWAL' && status !== 'TIDAK_HADIR') t.CHECK_IN = batas(new Date(estimasi.getTime() - (15 + acak() * 40) * 60_000));
      if (sudah('DIPANGGIL') && status !== 'CHECK_IN' && status !== 'TIDAK_HADIR') t.DIPANGGIL = batas(new Date(estimasi.getTime() + acak() * 6 * 60_000));
      if ((status === 'DILAYANI' || status === 'SELESAI') && t.DIPANGGIL) t.DILAYANI = batas(new Date(t.DIPANGGIL.getTime() + (1 + acak() * 3) * 60_000));
      if (status === 'SELESAI' && t.DILAYANI) t.SELESAI = batas(new Date(t.DILAYANI.getTime() + durasi * (0.6 + acak() * 0.8) * 60_000));
      if (status === 'TIDAK_HADIR') t.TIDAK_HADIR = akhir;

      const online = acak() < 0.66;
      const b = await prisma.booking.create({
        data: {
          kodeBooking: gladi ? 'FC-RAHMA7' : buatKodeBooking(acak),
          pasienId: pasien.id,
          ...(gladi ? { akunId: akunBudi!.id, noSuratKontrol: '0904R0011126K000219', keluhan: 'Kontrol rutin' } : {}),
          jenis: 'POLI',
          sesiPraktikId: s.id,
          tanggal: hariIni,
          penjaminId: pj.id,
          kuotaJkn: pakaiBpjs,
          nomorAntrean: formatNomorAntrean(s.jadwal.kodeAntrean, i),
          urutan: i,
          urutanPanggil: i * 10,
          estimasiDilayani: estimasi,
          status,
          sumber: gladi ? 'APP' : online ? (acak() < 0.6 ? 'APP' : 'WEB') : 'LOKET',
          noSep: pakaiBpjs && t.CHECK_IN ? `0904R001${String(Math.floor(acak() * 1e6)).padStart(6, '0')}` : null,
          checkInPada: t.CHECK_IN,
          dipanggilPada: t.DIPANGGIL,
          mulaiLayanPada: t.DILAYANI,
          selesaiPada: t.SELESAI,
          jumlahPanggil: t.DIPANGGIL ? 1 : 0,
          dibuatPada: dibuat,
        },
      });
      const urutanStatus: StatusBooking[] = ['TERJADWAL', 'CHECK_IN', 'DIPANGGIL', 'DILAYANI', 'SELESAI', 'TIDAK_HADIR'];
      let dari: StatusBooking | null = null;
      const riwayat = [];
      for (const st of urutanStatus) {
        const w = t[st];
        if (!w) continue;
        riwayat.push({ bookingId: b.id, dari, ke: st, taskIdBpjs: TASK_ID_PER_STATUS[st] ?? null, waktu: w, catatan: 'Data demo' });
        if (pakaiBpjs && dari === null) {
          logIntegrasi.push({ adapter: 'ANTREAN_BPJS', operasi: 'antrean/add', mode: 'SIMULASI', status: 'BERHASIL', durasiMs: 140 + Math.floor(acak() * 260), waktu: w, request: { kodeBooking: b.kodeBooking, nomorAntrean: b.nomorAntrean }, bookingId: b.id });
        }
        if (pakaiBpjs && TASK_ID_PER_STATUS[st]) {
          logIntegrasi.push({ adapter: 'ANTREAN_BPJS', operasi: 'antrean/updatewaktu', mode: 'SIMULASI', status: 'BERHASIL', durasiMs: 120 + Math.floor(acak() * 300), waktu: w, request: { kodeBooking: b.kodeBooking, taskId: TASK_ID_PER_STATUS[st] }, bookingId: b.id });
        }
        dari = st;
      }
      await prisma.riwayatStatus.createMany({ data: riwayat });
      jumlah++;
    }
    await prisma.sesiPraktik.update({
      where: { id: s.id },
      data: { urutanTerakhir: n, terpakaiJkn: jkn, terpakaiNonJkn: nonJkn, nomorDipanggil },
    });
  }
  if (logIntegrasi.length) await prisma.logIntegrasi.createMany({ data: logIntegrasi });
  if (sesiGladi && siti) {
    const g = await prisma.booking.findUnique({ where: { kodeBooking: 'FC-RAHMA7' } });
    if (g)
      console.log(
        `Karcis gladi: FC-RAHMA7 · ${g.nomorAntrean} · Poli ${sesiGladi.jadwal.poli.nama} (${sesiGladi.jadwal.poli.kode}) ${sesiGladi.jamMulai}–${sesiGladi.jamSelesai} · panggil dengan akun ${PERAWAT[sesiGladi.jadwal.poli.kode] ?? 'admin'}`,
      );
  } else console.log('Karcis gladi tidak dibuat: tidak ada sesi reguler yang sedang berjalan pada jam demo.');
  return jumlah;
}
