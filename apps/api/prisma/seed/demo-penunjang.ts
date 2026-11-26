/**
 * Data demo T4 (penunjang): satu hari kerja lab, radiologi, MCU, HD, dan rehab yang terlihat
 * hidup pada jam demo, ditambah skenario presentasi:
 *  - hasil lab Budi (LAB-0412) sudah diunggah dan menunggu validasi dr. Lestari → tombol
 *    "Validasi & terbitkan" di meja dokter;
 *  - hasil lama Budi (fungsi ginjal, MCU Gold, USG abdomen) sudah terbit;
 *  - order Rontgen Thorax dari dr. Rizki Savina menunggu dijadwalkan;
 *  - Hendra: HD rutin Senin & Kamis; Rina: kartu 8 sesi terapi (3 selesai).
 * Semua pasien di luar akun demo FIKTIF. Nilai hasil adalah contoh, bukan data klinis.
 */
import { buatKodeBooking, type StatusBooking } from '@firdaus/shared';
import { Prisma, type PrismaClient } from '../../src/generated/prisma/client';
import { hariIniRs, hariIso, sekarang, tambahHari, waktuRs } from '../../src/common/waktu';
import { buatPdfSederhana, simpanBerkas } from '../../src/penunjang/berkas';
import { AWALAN_UNIT } from '../../src/penunjang/penunjang.service';
import { generateBookingHd } from '../../src/penunjang/unit.service';

type Nilai = { nama: string; hasil: string; satuan?: string; rujukan?: string; tanda?: 'TINGGI' | 'RENDAH' | null };

const NAMA_DEMO = ['Ahmad Fauzan', 'Wulan Sari', 'Joko Hidayat', 'Ratna Saputri', 'Eko Gunawan', 'Lina Siregar', 'Dimas Pratama', 'Yanti Kurniawan', 'Bambang Setiawan', 'Maya Utami', 'Fajar Nugroho', 'Indah Permata', 'Taufik Harahap', 'Desi Rahmawati', 'Yudi Hartono', 'Laras Kinanti', 'Hadi Santoso', 'Tuti Maharani', 'Rizal Syahputra', 'Sri Handayani'];

const menitKeJam = (m: number) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
const jamKeMenit = (j: string) => Number(j.slice(0, 2)) * 60 + Number(j.slice(3, 5));

export async function isiDemoPenunjang(prisma: PrismaClient) {
  const kini = sekarang();
  const hariIni = hariIniRs();
  const lalu = (menit: number) => new Date(kini.getTime() - menit * 60_000);
  const [unitList, penjaminList, petugasList] = await Promise.all([prisma.unitPenunjang.findMany({ include: { layanan: true } }), prisma.penjamin.findMany(), prisma.petugas.findMany()]);
  const unit = new Map(unitList.map((u) => [u.kode, u]));
  const layanan = new Map(unitList.flatMap((u) => u.layanan).map((l) => [l.kode, l]));
  const umum = penjaminList.find((p) => p.kode === 'UMUM')!;
  const bpjs = penjaminList.find((p) => p.kode === 'BPJS')!;
  const petugas = (u: string) => petugasList.find((p) => p.username === u)!;
  const pasienRm = async (rm: string) => prisma.pasien.findFirstOrThrow({ where: { noRm: rm, statusVerifikasi: 'TERVERIFIKASI' }, include: { akun: true } });

  let iNama = 0;
  let rmDemo = 400000;
  const pasienDemo = async () =>
    prisma.pasien.create({
      data: {
        noRm: String(++rmDemo),
        nama: NAMA_DEMO[iNama++ % NAMA_DEMO.length],
        tglLahir: new Date(Date.UTC(1950 + ((iNama * 7) % 55), (iNama * 5) % 12, 1 + ((iNama * 3) % 27))),
        jenisKelamin: iNama % 2 ? 'L' : 'P',
        alamat: 'Jakarta Utara (data demo)',
        statusVerifikasi: 'TERVERIFIKASI',
        catatan: 'Pasien demo penunjang (fiktif)',
      },
    });

  /** Slot boleh belum ada (tanggal lampau); buat bila perlu. */
  const pastikanSlot = async (kodeUnit: string, tgl: Date, jamMulai: string) => {
    const u = unit.get(kodeUnit)!;
    const jamSelesai = u.tanpaSlotJam ? u.jamTutup : menitKeJam(jamKeMenit(jamMulai) + u.durasiSlotMenit);
    return prisma.slotPenunjang.upsert({
      where: { unitId_tanggal_jamMulai: { unitId: u.id, tanggal: tgl, jamMulai } },
      create: { unitId: u.id, tanggal: tgl, jamMulai, jamSelesai, kapasitas: u.kapasitasPerSlot },
      update: {},
    });
  };

  const nomorUrut = new Map<string, number>();
  const buatBooking = async (p: {
    pasienId: string;
    akunId?: string | null;
    unit: string;
    tanggal: Date;
    jam?: string;
    layanan?: string[];
    paket?: string;
    status: StatusBooking;
    terdaftar: Date;
    checkIn?: Date | null;
    selesai?: Date | null;
    penjaminId?: string;
    paketTerapiId?: string;
    sesiKe?: number;
    dikonfirmasi?: Date | null;
  }) => {
    const u = unit.get(p.unit)!;
    const slot = await pastikanSlot(p.unit, p.tanggal, p.jam ?? u.jamBuka);
    await prisma.slotPenunjang.update({ where: { id: slot.id }, data: { terpakai: { increment: 1 } } });
    const kunci = `${p.unit}|${p.tanggal.toISOString()}`;
    const urutan = (nomorUrut.get(kunci) ?? (await prisma.booking.count({ where: { slotPenunjang: { unitId: u.id, tanggal: p.tanggal } } }))) + 1;
    nomorUrut.set(kunci, urutan);
    const item = (p.layanan ?? []).map((k) => layanan.get(k)!);
    const paket = p.paket ? await prisma.paketMcu.findUniqueOrThrow({ where: { kode: p.paket } }) : null;
    const urutanStatus: StatusBooking[] = ['TERJADWAL', 'CHECK_IN', 'DIPANGGIL', 'DILAYANI', 'SELESAI'];
    const sampai = urutanStatus.indexOf(p.status);
    const waktu: Partial<Record<StatusBooking, Date>> = { TERJADWAL: p.terdaftar };
    if (sampai >= 1) waktu.CHECK_IN = p.checkIn ?? new Date((p.selesai ?? kini).getTime() - 25 * 60_000);
    if (sampai >= 2) waktu.DIPANGGIL = new Date(waktu.CHECK_IN!.getTime() + 8 * 60_000);
    if (sampai >= 3) waktu.DILAYANI = new Date(waktu.DIPANGGIL!.getTime() + 60_000);
    if (sampai >= 4) waktu.SELESAI = p.selesai ?? new Date(waktu.DILAYANI!.getTime() + 15 * 60_000);
    const b = await prisma.booking.create({
      data: {
        kodeBooking: buatKodeBooking(),
        pasienId: p.pasienId,
        akunId: p.akunId ?? null,
        jenis: u.jenis === 'RADIOLOGI' ? 'RADIOLOGI' : u.jenis,
        slotPenunjangId: slot.id,
        tanggal: p.tanggal,
        paketMcuId: paket?.id,
        penjaminId: p.penjaminId ?? umum.id,
        nomorAntrean: `${AWALAN_UNIT[p.unit]}-${String(urutan).padStart(3, '0')}`,
        urutan,
        urutanPanggil: urutan * 10,
        estimasiDilayani: waktuRs(p.tanggal, slot.jamMulai),
        status: p.status,
        sumber: p.akunId ? 'APP' : 'LOKET',
        totalBiaya: paket?.harga ?? item.reduce((a, l) => a + l.harga, 0),
        checkInPada: waktu.CHECK_IN,
        dipanggilPada: waktu.DIPANGGIL,
        mulaiLayanPada: waktu.DILAYANI,
        selesaiPada: waktu.SELESAI,
        dikonfirmasiPada: p.dikonfirmasi ?? null,
        paketTerapiId: p.paketTerapiId,
        sesiKe: p.sesiKe,
        dibuatPada: p.terdaftar,
        item: { create: item.map((l) => ({ layananId: l.id, harga: l.harga })) },
        ...(paket ? { pembayaran: { create: { jumlah: paket.harga, metode: 'QRIS', status: 'BERHASIL', referensi: `SIM-DEMO-${buatKodeBooking().slice(3)}`, kedaluwarsaPada: new Date(p.terdaftar.getTime() + 30 * 60_000), dibayarPada: new Date(p.terdaftar.getTime() + 4 * 60_000) } } } : {}),
      },
    });
    let dari: StatusBooking | null = null;
    for (const st of urutanStatus.slice(0, sampai + 1)) {
      await prisma.riwayatStatus.create({ data: { bookingId: b.id, dari, ke: st, waktu: waktu[st]!, catatan: 'Data demo' } });
      dari = st;
    }
    return b;
  };

  const awalan = { LAB: 0, RAD: 0, MCU: 0 } as Record<string, number>;
  const buatHasil = async (p: { bookingId: string; awalan: 'LAB' | 'RAD' | 'MCU'; nomor?: number; judul: string; nilai?: Nilai[]; kesan?: string; pengunggah: string; validator: string; diunggah: Date; divalidasi?: Date; catatanDokter?: string }) => {
    const nomor = `${p.awalan}-${String(p.nomor ?? 380 + ++awalan[p.awalan]).padStart(4, '0')}`;
    const baris = [
      ...(p.nilai ?? []).map((n) => `${n.nama.padEnd(28)} ${`${n.hasil} ${n.satuan ?? ''}`.padEnd(16)} ${(n.rujukan ?? '').padEnd(14)} ${n.tanda === 'TINGGI' ? 'TINGGI' : n.tanda === 'RENDAH' ? 'RENDAH' : ''}`),
      ...(p.kesan ? ['', 'Kesan:', p.kesan] : []),
      ...(p.catatanDokter ? ['', `Catatan dokter: ${p.catatanDokter}`] : []),
    ];
    const lokasi = await simpanBerkas('hasil', `${nomor}.pdf`, buatPdfSederhana(`${nomor} - ${p.judul}`, baris));
    return prisma.hasilPenunjang.create({
      data: {
        bookingId: p.bookingId,
        nomor,
        judul: p.judul,
        nilai: p.nilai ? (p.nilai as Prisma.InputJsonValue) : Prisma.JsonNull,
        kesan: p.kesan,
        catatanDokter: p.catatanDokter,
        lokasiFile: lokasi,
        namaFile: `${nomor}.pdf`,
        status: p.divalidasi ? 'TERVALIDASI' : 'DRAF',
        diunggahOleh: petugas(p.pengunggah).id,
        validatorId: petugas(p.validator).id,
        divalidasiOleh: p.divalidasi ? petugas(p.validator).id : null,
        diunggahPada: p.diunggah,
        divalidasiPada: p.divalidasi,
        terbitPada: p.divalidasi,
      },
    });
  };

  // ── Skenario akun demo Budi ──
  const budi = await pasienRm('102345');
  const rafa = await pasienRm('102347');
  const akunBudi = budi.akun[0]?.akunId ?? null;
  const kemarin = tambahHari(hariIni, -1);

  const labBudi = await buatBooking({
    pasienId: budi.id,
    akunId: akunBudi,
    unit: 'LAB',
    tanggal: hariIni,
    layanan: ['LAB-LIPID', 'LAB-GDP'],
    status: 'SELESAI',
    terdaftar: waktuRs(kemarin, '19:04'),
    checkIn: lalu(118),
    selesai: lalu(108),
  });
  await buatHasil({
    bookingId: labBudi.id,
    awalan: 'LAB',
    nomor: 412,
    judul: 'Profil Lipid & Gula Darah Puasa',
    pengunggah: 'lab',
    validator: 'dr.lab',
    diunggah: lalu(12),
    nilai: [
      { nama: 'Gula Darah Puasa', hasil: '128', satuan: 'mg/dL', rujukan: '70–99', tanda: 'TINGGI' },
      { nama: 'Kolesterol Total', hasil: '236', satuan: 'mg/dL', rujukan: '< 200', tanda: 'TINGGI' },
      { nama: 'HDL', hasil: '48', satuan: 'mg/dL', rujukan: '> 40', tanda: null },
      { nama: 'LDL', hasil: '151', satuan: 'mg/dL', rujukan: '< 160', tanda: null },
      { nama: 'Trigliserida', hasil: '142', satuan: 'mg/dL', rujukan: '< 150', tanda: null },
    ],
  });

  const ginjal = await buatBooking({ pasienId: budi.id, akunId: akunBudi, unit: 'LAB', tanggal: tambahHari(hariIni, -23), layanan: ['LAB-GINJAL'], status: 'SELESAI', terdaftar: waktuRs(tambahHari(hariIni, -24), '20:10'), selesai: waktuRs(tambahHari(hariIni, -23), '08:05') });
  await buatHasil({
    bookingId: ginjal.id,
    awalan: 'LAB',
    nomor: 381,
    judul: 'Fungsi Ginjal (Ureum, Kreatinin)',
    pengunggah: 'lab',
    validator: 'dr.lab',
    diunggah: waktuRs(tambahHari(hariIni, -23), '10:20'),
    divalidasi: waktuRs(tambahHari(hariIni, -23), '10:52'),
    nilai: [
      { nama: 'Ureum', hasil: '28', satuan: 'mg/dL', rujukan: '15–40', tanda: null },
      { nama: 'Kreatinin', hasil: '0,9', satuan: 'mg/dL', rujukan: '0,7–1,3', tanda: null },
    ],
  });

  const tglMcu = tambahHari(hariIni, -105);
  const mcu = await buatBooking({ pasienId: budi.id, akunId: akunBudi, unit: 'MCU', tanggal: tglMcu, paket: 'MCU-GOLD', status: 'SELESAI', terdaftar: waktuRs(tambahHari(tglMcu, -6), '12:30'), selesai: waktuRs(tglMcu, '10:40') });
  await buatHasil({
    bookingId: mcu.id,
    awalan: 'MCU',
    nomor: 219,
    judul: 'MCU Gold',
    pengunggah: 'mcu',
    validator: 'dr.mcu',
    diunggah: waktuRs(tambahHari(tglMcu, 1), '14:00'),
    divalidasi: waktuRs(tambahHari(tglMcu, 2), '09:15'),
    nilai: [
      { nama: 'Tekanan Darah', hasil: '128/84', satuan: 'mmHg', rujukan: '< 130/85', tanda: null },
      { nama: 'Indeks Massa Tubuh', hasil: '26,1', satuan: 'kg/m²', rujukan: '18,5–24,9', tanda: 'TINGGI' },
      { nama: 'Gula Darah Puasa', hasil: '104', satuan: 'mg/dL', rujukan: '70–99', tanda: 'TINGGI' },
      { nama: 'Kreatinin', hasil: '0,9', satuan: 'mg/dL', rujukan: '0,7–1,3', tanda: null },
      { nama: 'SGPT', hasil: '31', satuan: 'U/L', rujukan: '< 41', tanda: null },
    ],
    kesan: 'Secara umum sehat untuk bekerja (fit to work). Berat badan berlebih dan gula darah puasa sedikit di atas normal: perbaiki pola makan dan olahraga rutin.',
  });

  const tglUsg = tambahHari(hariIni, -267);
  const usg = await buatBooking({ pasienId: budi.id, akunId: akunBudi, unit: 'RAD-USG', tanggal: tglUsg, jam: '09:00', layanan: ['USG-ABD'], status: 'SELESAI', terdaftar: waktuRs(tambahHari(tglUsg, -2), '16:00'), selesai: waktuRs(tglUsg, '09:24') });
  await buatHasil({
    bookingId: usg.id,
    awalan: 'RAD',
    nomor: 142,
    judul: 'USG Abdomen',
    pengunggah: 'radiologi',
    validator: 'dr.rad',
    diunggah: waktuRs(tglUsg, '13:10'),
    divalidasi: waktuRs(tglUsg, '15:40'),
    kesan: 'Hepar, kandung empedu, pankreas, lien, dan kedua ginjal dalam batas normal. Tidak tampak batu maupun massa.',
  });

  // Anak (Rafa): urine lengkap hari ini, sampel sudah diambil, hasil belum diunggah.
  await buatBooking({ pasienId: rafa.id, akunId: akunBudi, unit: 'LAB', tanggal: hariIni, layanan: ['LAB-UL'], status: 'SELESAI', terdaftar: waktuRs(kemarin, '20:15'), checkIn: lalu(45), selesai: lalu(32) });

  // Order Rontgen Thorax dari dr. Rizki Savina (Poli Penyakit Dalam) untuk Budi.
  const drRizki = await prisma.dokter.findFirstOrThrow({ where: { nama: { startsWith: 'dr. Rizki Savina' } } });
  await prisma.orderPenunjang.create({
    data: { pasienId: budi.id, layananId: layanan.get('RO-THORAX')!.id, dokterId: drRizki.id, catatanKlinis: 'Batuk 3 minggu, evaluasi paru', dibuatPada: lalu(60 * 26) },
  });

  // ── Laboratorium hari ini: antrean tanpa jam ──
  const statusMenurutWaktu = (mulai: Date, durasi: number): { status: StatusBooking; checkIn?: Date; selesai?: Date } => {
    if (mulai.getTime() + (durasi + 5) * 60_000 < kini.getTime()) return { status: 'SELESAI', checkIn: new Date(mulai.getTime() - 12 * 60_000), selesai: new Date(mulai.getTime() + durasi * 60_000) };
    if (mulai <= kini) return { status: 'DILAYANI', checkIn: new Date(mulai.getTime() - 10 * 60_000) };
    if (mulai.getTime() - 45 * 60_000 < kini.getTime()) return { status: 'CHECK_IN', checkIn: lalu(6) };
    return { status: 'TERJADWAL' };
  };
  const labPaket = [['LAB-DL'], ['LAB-GDP', 'LAB-KOL'], ['LAB-UL'], ['LAB-AU'], ['LAB-HBA1C'], ['LAB-DL', 'LAB-UL'], ['LAB-LIPID'], ['LAB-GDS'], ['LAB-HATI'], ['LAB-GINJAL']];
  const labMenunggu: { id: string; judul: string; nilai: Nilai[] }[] = [];
  for (let i = 0; i < labPaket.length; i++) {
    const p = await pasienDemo();
    const datang = waktuRs(hariIni, menitKeJam(7 * 60 + i * 18));
    const s = statusMenurutWaktu(datang, 10);
    const b = await buatBooking({ pasienId: p.id, unit: 'LAB', tanggal: hariIni, layanan: labPaket[i], status: s.status, terdaftar: waktuRs(kemarin, menitKeJam(17 * 60 + i * 11)), checkIn: s.checkIn, selesai: s.selesai });
    if (s.status === 'SELESAI' && labMenunggu.length < 3) {
      const nama = labPaket[i].map((k) => layanan.get(k)!.nama).join(' & ');
      labMenunggu.push({ id: b.id, judul: nama, nilai: [{ nama: layanan.get(labPaket[i][0])!.nama, hasil: i % 2 ? '7,1' : '14,2', satuan: i % 2 ? '%' : 'g/dL', rujukan: i % 2 ? '< 5,7' : '13–17', tanda: i % 2 ? 'TINGGI' : null }] });
    }
  }
  for (const [i, m] of labMenunggu.entries()) {
    await buatHasil({ bookingId: m.id, awalan: 'LAB', nomor: 405 + i * 2, judul: m.judul, nilai: m.nilai, pengunggah: 'lab', validator: 'dr.lab', diunggah: lalu(40 - i * 9) });
  }

  // ── Radiologi hari ini: slot per alat ──
  const radiologi: { unit: string; jam: string; layanan: string; durasi: number }[] = [
    { unit: 'RAD-RO', jam: '08:00', layanan: 'RO-THORAX', durasi: 10 },
    { unit: 'RAD-RO', jam: '08:20', layanan: 'RO-EKSTREM', durasi: 10 },
    { unit: 'RAD-RO', jam: '08:40', layanan: 'RO-THORAX', durasi: 10 },
    { unit: 'RAD-RO', jam: '09:20', layanan: 'RO-LUMBAL', durasi: 15 },
    { unit: 'RAD-RO', jam: '10:00', layanan: 'RO-THORAX', durasi: 10 },
    { unit: 'RAD-RO', jam: '10:30', layanan: 'RO-EKSTREM', durasi: 10 },
    { unit: 'RAD-RO', jam: '11:10', layanan: 'RO-THORAX', durasi: 10 },
    { unit: 'RAD-USG', jam: '08:00', layanan: 'USG-ABD', durasi: 20 },
    { unit: 'RAD-USG', jam: '08:40', layanan: 'USG-MAMMAE', durasi: 20 },
    { unit: 'RAD-USG', jam: '09:20', layanan: 'USG-TIROID', durasi: 20 },
    { unit: 'RAD-USG', jam: '10:20', layanan: 'USG-ABD', durasi: 20 },
    { unit: 'RAD-USG', jam: '11:00', layanan: 'USG-MAMMAE', durasi: 20 },
    { unit: 'RAD-CT', jam: '08:00', layanan: 'CT-KEPALA', durasi: 20 },
    { unit: 'RAD-CT', jam: '09:00', layanan: 'CT-THORAX', durasi: 20 },
    { unit: 'RAD-CT', jam: '10:00', layanan: 'CT-KEPALA-K', durasi: 20 },
    { unit: 'RAD-CT', jam: '11:00', layanan: 'CT-KEPALA', durasi: 20 },
  ];
  let radDraf = 0;
  for (const r of radiologi) {
    if (!unit.get(r.unit)!.hariBuka.includes(hariIso(hariIni))) break;
    const p = await pasienDemo();
    const s = statusMenurutWaktu(waktuRs(hariIni, r.jam), r.durasi);
    const b = await buatBooking({ pasienId: p.id, unit: r.unit, tanggal: hariIni, jam: r.jam, layanan: [r.layanan], status: s.status, terdaftar: waktuRs(tambahHari(hariIni, -2), '15:30'), checkIn: s.checkIn, selesai: s.selesai });
    if (s.status === 'SELESAI' && radDraf < 2) {
      radDraf++;
      await buatHasil({ bookingId: b.id, awalan: 'RAD', judul: layanan.get(r.layanan)!.nama, kesan: radDraf === 1 ? 'Cor dan pulmo dalam batas normal. Tidak tampak infiltrat maupun efusi pleura.' : 'Struktur tulang intak, tidak tampak garis fraktur. Jaringan lunak sekitar baik.', pengunggah: 'radiologi', validator: 'dr.rad', diunggah: lalu(20 + radDraf * 7) });
    }
  }

  // ── MCU hari ini ──
  if (unit.get('MCU')!.hariBuka.includes(hariIso(hariIni))) {
    for (const [i, paket] of ['MCU-PLATINUM', 'MCU-GOLD', 'MCU-SILVER', 'MCU-GOLD'].entries()) {
      const p = await pasienDemo();
      const status: StatusBooking = i === 0 ? 'DILAYANI' : i === 1 ? 'CHECK_IN' : 'TERJADWAL';
      await buatBooking({ pasienId: p.id, unit: 'MCU', tanggal: hariIni, paket, status, terdaftar: waktuRs(tambahHari(hariIni, -3 - i), '11:20'), checkIn: status !== 'TERJADWAL' ? lalu(50 - i * 15) : null });
    }
  }

  // ── Hemodialisa: jadwal rutin pasien fiktif + Hendra (akun demo) ──
  const shift = ['PAGI', 'SIANG', 'SIANG', 'PAGI', 'SORE', 'SIANG', 'PAGI'] as const;
  for (let i = 0; i < 7; i++) {
    const p = await pasienDemo();
    await prisma.jadwalHd.create({ data: { pasienId: p.id, hari: i < 5 ? [3, 6] : [1, 4], shift: shift[i], mesin: `HD-0${(i % 8) + 1}`, mulai: tambahHari(hariIni, -200) } });
  }
  // Slot HD untuk 4 minggu ke belakang agar kartu "bulan ini" terisi.
  for (let d = -28; d < 0; d++) {
    const t = tambahHari(hariIni, d);
    if (!unit.get('HD')!.hariBuka.includes(hariIso(t))) continue;
    for (const jam of ['06:00', '11:00', '16:00']) await pastikanSlot('HD', t, jam);
  }
  await generateBookingHd(prisma, { mulai: tambahHari(hariIni, -28), jumlahHari: 42 });
  const hdLalu = await prisma.booking.findMany({ where: { jenis: 'HD', tanggal: { lt: hariIni }, status: 'TERJADWAL' }, include: { slotPenunjang: true } });
  for (const b of hdLalu) {
    const mulai = waktuRs(b.tanggal, b.slotPenunjang!.jamMulai);
    const selesai = new Date(mulai.getTime() + 4.5 * 3_600_000);
    await prisma.booking.update({ where: { id: b.id }, data: { status: 'SELESAI', checkInPada: new Date(mulai.getTime() - 20 * 60_000), mulaiLayanPada: mulai, selesaiPada: selesai } });
    await prisma.riwayatStatus.create({ data: { bookingId: b.id, dari: 'TERJADWAL', ke: 'SELESAI', waktu: selesai, catatan: 'Data demo' } });
  }
  const hdHariIni = await prisma.booking.findMany({ where: { jenis: 'HD', tanggal: hariIni }, include: { slotPenunjang: true }, orderBy: { urutan: 'asc' } });
  for (const [i, b] of hdHariIni.entries()) {
    const mulai = waktuRs(hariIni, b.slotPenunjang!.jamMulai);
    if (mulai.getTime() - 40 * 60_000 < kini.getTime() && i % 3 !== 2) {
      await prisma.booking.update({ where: { id: b.id }, data: { status: 'CHECK_IN', checkInPada: new Date(Math.min(kini.getTime(), mulai.getTime()) - 15 * 60_000) } });
      await prisma.riwayatStatus.create({ data: { bookingId: b.id, dari: 'TERJADWAL', ke: 'CHECK_IN', waktu: lalu(15), catatan: 'Data demo' } });
    } else if (i % 2 === 0) {
      await prisma.booking.update({ where: { id: b.id }, data: { dikonfirmasiPada: lalu(60 * 14) } });
    }
  }
  // Satu permintaan tukar jadwal menunggu keputusan petugas HD.
  const minta = hdHariIni.find((b) => b.status === 'TERJADWAL' && b.slotPenunjang!.jamMulai === '11:00') ?? hdHariIni.at(-1);
  if (minta) {
    const besok = tambahHari(hariIni, 1);
    const tujuan = await prisma.slotPenunjang.findFirst({ where: { unitId: unit.get('HD')!.id, tanggal: { gte: besok }, jamMulai: '11:00', status: 'BUKA' }, orderBy: { tanggal: 'asc' } });
    if (tujuan) await prisma.permintaanTukar.create({ data: { bookingId: minta.id, slotTujuanId: tujuan.id, alasan: 'Ada acara keluarga, mohon pindah sehari', dibuatPada: lalu(90) } });
  }

  // ── Rehab: kartu 8 sesi Rina (3 sesi lalu + sesi 4 terjadwal) ──
  const rina = await pasienRm('110025');
  const paket = await prisma.paketTerapi.findFirstOrThrow({ where: { pasienId: rina.id } });
  const tensId = paket.layananId;
  const kodeTens = [...layanan.values()].find((l) => l.id === tensId)!.kode;
  const hariRehab = unit.get('REHAB')!.hariBuka;
  const hariKerja = (dari: Date, arah: 1 | -1) => {
    let t = dari;
    while (!hariRehab.includes(hariIso(t))) t = tambahHari(t, arah);
    return t;
  };
  for (let s = 1; s <= 3; s++) {
    const t = hariKerja(tambahHari(hariIni, -7 * (4 - s)), -1);
    await buatBooking({ pasienId: rina.id, akunId: rina.akun[0]?.akunId, unit: 'REHAB', tanggal: t, jam: '10:00', layanan: [kodeTens], status: 'SELESAI', terdaftar: waktuRs(tambahHari(t, -3), '19:00'), selesai: waktuRs(t, '10:25'), paketTerapiId: paket.id, sesiKe: s });
  }
  const sesi4 = hariKerja(tambahHari(hariIni, 1), 1);
  await buatBooking({ pasienId: rina.id, akunId: rina.akun[0]?.akunId, unit: 'REHAB', tanggal: sesi4, jam: '10:00', layanan: [kodeTens], status: 'TERJADWAL', terdaftar: lalu(60 * 30), paketTerapiId: paket.id, sesiKe: 4 });
  await prisma.paketTerapi.update({ where: { id: paket.id }, data: { sesiTerpakai: 3 } });

  // Status slot penuh disamakan dengan isinya.
  await prisma.$executeRaw`UPDATE slot_penunjang SET status = 'PENUH' WHERE terpakai >= kapasitas AND status = 'BUKA'`;

  return prisma.booking.count({ where: { jenis: { not: 'POLI' } } });
}
