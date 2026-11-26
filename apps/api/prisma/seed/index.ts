/**
 * Seed data demo Firdaus Care.
 * Jalankan: pnpm db:seed (atau otomatis setelah pnpm db:reset).
 * PERINGATAN: seed MENGOSONGKAN semua tabel terlebih dahulu. Hanya untuk lingkungan demo.
 */
import 'dotenv/config';
import { hash } from '@node-rs/argon2';
import { jamKeMenit, menitKeJam } from '@firdaus/shared';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../../src/generated/prisma/client';
import { hariIniRs, tambahHari, tanggal } from '../../src/common/waktu';
import { generateSesiPraktik, generateSlotPenunjang } from '../../src/jadwal/generator';
import { isiDemoHariIni } from './demo-hari-ini';
import { isiDemoPenunjang } from './demo-penunjang';
import { rm } from 'node:fs/promises';
import { AKAR_BERKAS } from '../../src/penunjang/berkas';
import { generateBookingHd } from '../../src/penunjang/unit.service';
import { POLI } from './data/poli';
import { DOKTER } from './data/dokter';
import { UNIT_PENUNJANG } from './data/penunjang';
import { PAKET_MCU } from './data/mcu';
import { isiRiwayatDemo } from './riwayat-demo';
import { HARI_LIBUR, KELAS_KAMAR, PENGATURAN, PENJAMIN, TEMPLATE_NOTIFIKASI } from './data/lainnya';
import {
  AKUN_DEMO,
  KATA_SANDI_DEMO,
  PASIEN_BARU,
  PASIEN_SIMRS,
  PESERTA_BPJS,
  PETUGAS,
  RUJUKAN,
} from './data/pasien';

const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }) });

const MAKS_KUOTA = 30;
const PORSI_JKN = 0.65;
const JAM_SELESAI_TENTATIF = 3 * 60;

async function kosongkanSemuaTabel() {
  const tabel = await prisma.$queryRaw<{ tablename: string }[]>`
    SELECT tablename FROM pg_tables WHERE schemaname = 'public' AND tablename <> '_prisma_migrations'`;
  if (tabel.length) {
    await prisma.$executeRawUnsafe(`TRUNCATE ${tabel.map((t) => `"${t.tablename}"`).join(', ')} RESTART IDENTITY CASCADE`);
  }
  // Berkas hasil & pengantar lama ikut dibersihkan karena barisnya sudah terhapus.
  await rm(AKAR_BERKAS, { recursive: true, force: true });
}

async function seedPoliDanDokter() {
  const poliId = new Map<string, string>();
  const durasiPoli = new Map<string, number>();
  for (const [i, p] of POLI.entries()) {
    const row = await prisma.poli.create({
      data: { kode: p.kode, nama: p.nama, slug: p.slug, kodeBpjs: p.kodeBpjs, lokasi: p.lokasi, layanan: p.layanan, urutan: i + 1 },
    });
    poliId.set(p.kode, row.id);
    durasiPoli.set(p.kode, p.durasi ?? 10);
  }

  // Huruf awalan antrean per poli: tiap kombinasi dokter + jenis klinik dapat huruf sendiri (PDA, PDB, ...).
  const hurufAntrean = new Map<string, Map<string, string>>();
  const kodeAntrean = (poli: string, kunci: string) => {
    const peta = hurufAntrean.get(poli) ?? new Map<string, string>();
    hurufAntrean.set(poli, peta);
    if (!peta.has(kunci)) {
      // Huruf I dan O dilewati (mirip angka 1 & 0), juga gabungan yang terbaca sebagai kata/singkatan lain.
      const terpakai = new Set(peta.values());
      const huruf = 'ABCDEFGHJKLMNPQRSTUVWXYZ'.split('').find((h) => !terpakai.has(h) && !['PDF', 'OKE', 'BDS'].includes(poli + h))!;
      peta.set(kunci, huruf);
    }
    return poli + peta.get(kunci)!;
  };

  let jumlahJadwal = 0;
  for (const d of DOKTER) {
    const dokter = await prisma.dokter.create({
      data: { nama: d.nama, spesialisasi: d.spesialisasi, denganPerjanjian: d.perjanjian ?? false },
    });
    for (const praktik of d.praktik) {
      const id = poliId.get(praktik.poli);
      if (!id) throw new Error(`Poli ${praktik.poli} tidak ada (dokter ${d.nama})`);
      for (const j of praktik.jadwal) {
        const mulai = jamKeMenit(j.mulai);
        const selesai = j.selesai ? jamKeMenit(j.selesai) : Math.min(mulai + JAM_SELESAI_TENTATIF, 23 * 60);
        const klinik = j.klinik ?? 'REGULER';
        const durasiRata = d.perjanjian ? 45 : durasiPoli.get(praktik.poli)!;
        const total = Math.max(4, Math.min(MAKS_KUOTA, Math.floor((selesai - mulai) / durasiRata)));
        const kuotaJkn = klinik === 'REGULER' ? Math.round(total * PORSI_JKN) : 0;
        for (const hari of j.hari) {
          await prisma.jadwalPraktik.create({
            data: {
              dokterId: dokter.id,
              poliId: id,
              hari,
              jamMulai: j.mulai,
              jamSelesai: menitKeJam(selesai),
              selesaiTentatif: j.selesai === null,
              jenisKlinik: klinik,
              kuotaJkn,
              kuotaNonJkn: total - kuotaJkn,
              durasiRataMenit: durasiRata,
              kodeAntrean: kodeAntrean(praktik.poli, `${dokter.id}:${klinik}`),
              catatan: j.catatan,
            },
          });
          jumlahJadwal++;
        }
      }
    }
  }
  return { poli: POLI.length, dokter: DOKTER.length, jadwal: jumlahJadwal };
}

async function seedPenunjang() {
  const layananId = new Map<string, string>();
  for (const [i, u] of UNIT_PENUNJANG.entries()) {
    const unit = await prisma.unitPenunjang.create({
      data: {
        kode: u.kode,
        nama: u.nama,
        jenis: u.jenis,
        modalitas: u.modalitas,
        lokasi: u.lokasi,
        hariBuka: u.hariBuka,
        jamBuka: u.jamBuka,
        jamTutup: u.jamTutup,
        durasiSlotMenit: u.durasiSlotMenit,
        kapasitasPerSlot: u.kapasitasPerSlot,
        tanpaSlotJam: u.tanpaSlotJam ?? false,
        urutan: i + 1,
      },
    });
    for (const l of u.layanan) {
      const row = await prisma.layananPenunjang.create({
        data: {
          unitId: unit.id,
          kode: l.kode,
          nama: l.nama,
          kategori: l.kategori,
          harga: l.harga,
          butuhPengantar: l.pengantar ?? false,
          butuhPuasa: Boolean(l.puasaJam),
          lamaPuasaJam: l.puasaJam,
          persiapan: l.persiapan ?? (l.puasaJam ? `Puasa ${l.puasaJam} jam sebelum pemeriksaan (boleh minum air putih).` : null),
          durasiMenit: l.durasi ?? 15,
          estimasiHasil: l.estimasiHasil,
        },
      });
      layananId.set(l.kode, row.id);
    }
  }

  for (const [i, p] of PAKET_MCU.entries()) {
    await prisma.paketMcu.create({
      data: {
        kode: p.kode,
        nama: p.nama,
        deskripsi: p.deskripsi,
        harga: p.harga,
        persiapan: p.persiapan,
        urutan: i + 1,
        item: {
          create: p.item.map((it, n) => ({
            nama: it.nama,
            urutan: n + 1,
            layananId: it.layanan ? layananId.get(it.layanan) : null,
          })),
        },
      },
    });
  }
  return { unit: UNIT_PENUNJANG.length, layanan: layananId.size, paketMcu: PAKET_MCU.length, layananId };
}

async function seedReferensi() {
  await prisma.penjamin.createMany({ data: PENJAMIN.map((p, i) => ({ ...p, urutan: i + 1 })) });
  await prisma.pengaturan.createMany({
    data: PENGATURAN.map((p) => ({ kunci: p.kunci, nilai: p.nilai as never, keterangan: p.keterangan })),
  });
  await prisma.templateNotifikasi.createMany({
    data: TEMPLATE_NOTIFIKASI.flatMap((t) =>
      // Tanda *tebal* hanya berlaku di WhatsApp; dibuang untuk push notification.
      (['WA', 'PUSH'] as const).map((kanal) => ({ ...t, isi: kanal === 'PUSH' ? t.isi.replace(/\*/g, '') : t.isi, kanal })),
    ),
  });
  await prisma.kelasKamar.createMany({ data: KELAS_KAMAR.map((k, i) => ({ ...k, urutan: i + 1 })) });
  await prisma.hariLibur.createMany({ data: HARI_LIBUR.map((h) => ({ tanggal: tanggal(h.tanggal), keterangan: h.keterangan })) });
}

async function seedSistemLuar() {
  const hariIni = hariIniRs();
  await prisma.simPasienSimrs.createMany({
    data: PASIEN_SIMRS.map(({ peran: _peran, tglLahir, ...p }) => ({ ...p, tglLahir: tanggal(tglLahir) })),
  });
  await prisma.simPesertaBpjs.createMany({
    data: PESERTA_BPJS.map(({ tglLahir, ...p }) => ({ ...p, tglLahir: tanggal(tglLahir) })),
  });
  await prisma.simRujukan.createMany({
    data: RUJUKAN.map(({ hariTglRujukan, hariTglRencana, ...r }) => ({
      ...r,
      tglRujukan: tambahHari(hariIni, hariTglRujukan),
      tglRencana: hariTglRencana === undefined ? null : tambahHari(hariIni, hariTglRencana),
    })),
  });
}

async function seedPasienDanAkun(layananId: Map<string, string>) {
  const pasienId = new Map<string, string>();
  const simrs = new Map(PASIEN_SIMRS.map((p) => [p.noRm, p]));

  for (const akun of AKUN_DEMO) {
    const a = await prisma.akun.create({ data: { noHp: akun.noHp, nama: akun.nama } });
    await prisma.persetujuan.create({ data: { akunId: a.id, versi: '2026-11' } });
    for (const { noRm, hubungan } of akun.pasien) {
      const s = simrs.get(noRm)!;
      const p = await prisma.pasien.create({
        data: {
          noRm: s.noRm,
          nik: s.nik,
          noBpjs: s.noBpjs,
          nama: s.nama,
          tempatLahir: s.tempatLahir,
          tglLahir: tanggal(s.tglLahir),
          jenisKelamin: s.jenisKelamin,
          alamat: s.alamat,
          noHp: s.noHp ?? akun.noHp,
          golonganDarah: s.golonganDarah,
          statusVerifikasi: 'TERVERIFIKASI',
        },
      });
      pasienId.set(noRm, p.id);
      await prisma.akunPasien.create({ data: { akunId: a.id, pasienId: p.id, hubungan } });
    }
  }

  for (const b of PASIEN_BARU) {
    const a = await prisma.akun.create({ data: { noHp: b.noHp, nama: b.nama } });
    await prisma.persetujuan.create({ data: { akunId: a.id, versi: '2026-11' } });
    const p = await prisma.pasien.create({
      data: {
        nik: b.nik,
        nama: b.nama,
        tempatLahir: b.tempatLahir,
        tglLahir: tanggal(b.tglLahir),
        jenisKelamin: b.jenisKelamin,
        alamat: b.alamat,
        noHp: b.noHp,
        statusVerifikasi: 'BARU',
      },
    });
    await prisma.akunPasien.create({ data: { akunId: a.id, pasienId: p.id, hubungan: 'DIRI_SENDIRI' } });
  }

  // Contoh kemungkinan pasien ganda (NIK sama dengan 2 catatan SIMRS).
  const ganda = PASIEN_SIMRS.find((p) => p.noRm === '112090')!;
  await prisma.pasien.create({
    data: {
      nik: ganda.nik,
      nama: ganda.nama,
      tempatLahir: ganda.tempatLahir,
      tglLahir: tanggal(ganda.tglLahir),
      jenisKelamin: ganda.jenisKelamin,
      alamat: ganda.alamat,
      statusVerifikasi: 'GANDA',
      catatan: 'NIK cocok dengan 2 nomor RM di SIMRS (065501 dan 112090). Perlu pengecekan rekam medis.',
    },
  });

  const hariIni = hariIniRs();
  await prisma.jadwalHd.create({
    data: { pasienId: pasienId.get('076540')!, hari: [1, 4], shift: 'PAGI', mesin: 'HD-03', mulai: tambahHari(hariIni, -180) },
  });

  const dokterRehab = await prisma.dokter.findFirstOrThrow({ where: { nama: { startsWith: 'dr. Natanael' } } });
  await prisma.paketTerapi.create({
    data: {
      pasienId: pasienId.get('110025')!,
      layananId: layananId.get('RM-TENS')!,
      dokterId: dokterRehab.id,
      jumlahSesi: 8,
      sesiTerpakai: 3,
      berlakuSampai: tambahHari(hariIni, 45),
    },
  });

  return { akun: AKUN_DEMO.length + PASIEN_BARU.length, pasien: pasienId.size + PASIEN_BARU.length + 1 };
}

async function seedPetugas() {
  const hashSandi = await hash(KATA_SANDI_DEMO);
  const poli = new Map((await prisma.poli.findMany()).map((p) => [p.kode, p.id]));
  const unit = new Map((await prisma.unitPenunjang.findMany()).map((u) => [u.kode, u.id]));
  for (const p of PETUGAS) {
    await prisma.petugas.create({
      data: {
        username: p.username,
        nama: p.nama,
        peran: p.peran,
        hashKataSandi: hashSandi,
        poliId: p.poli ? poli.get(p.poli) : null,
        unitPenunjangId: p.unit ? unit.get(p.unit) : null,
      },
    });
  }
  return PETUGAS.length;
}

async function main() {
  const mulai = Date.now();
  console.log('Mengosongkan tabel...');
  await kosongkanSemuaTabel();

  const ringkasan: Record<string, number> = {};
  Object.assign(ringkasan, await seedPoliDanDokter());
  const { layananId, ...penunjang } = await seedPenunjang();
  Object.assign(ringkasan, penunjang);
  await seedReferensi();
  ringkasan.penjamin = PENJAMIN.length;
  await seedSistemLuar();
  ringkasan.pesertaBpjsSimulasi = PESERTA_BPJS.length;
  ringkasan.pasienSimrsSimulasi = PASIEN_SIMRS.length;
  Object.assign(ringkasan, await seedPasienDanAkun(layananId));
  ringkasan.petugas = await seedPetugas();
  ringkasan.sesiPraktik30Hari = await generateSesiPraktik(prisma);
  ringkasan.slotPenunjang30Hari = await generateSlotPenunjang(prisma);
  // Pasien HD rutin: jadwal 14 hari ke depan dibuat dari jadwal rutinnya (seperti tugas harian).
  ringkasan.bookingHdRutin = await generateBookingHd(prisma);
  // Uji otomatis butuh sesi kosong: SEED_DEMO_HARI_INI=false mematikan data demo hari ini.
  if (process.env.SEED_DEMO_HARI_INI !== 'false') {
    ringkasan.bookingDemoHariIni = await isiDemoHariIni(prisma);
    ringkasan.bookingDemoPenunjang = await isiDemoPenunjang(prisma);
    // DATA DEMO 30 hari terakhir untuk halaman Laporan (T6).
    ringkasan.kunjunganRiwayat30Hari = await isiRiwayatDemo(prisma);
  }

  console.table(ringkasan);
  console.log(`Seed selesai dalam ${((Date.now() - mulai) / 1000).toFixed(1)} detik.`);
  console.log(`Login petugas demo: username di prisma/seed/data/pasien.ts, kata sandi "${KATA_SANDI_DEMO}".`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
