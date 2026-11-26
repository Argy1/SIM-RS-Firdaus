import type {} from 'multer';
import { HttpStatus, Inject, Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { buatKodeBooking, formatTanggalPanjang, NAMA_HARI, NilaiHasilSkema, type BuatBookingPenunjang } from '@firdaus/shared';
import { Prisma, type JenisBooking, type JenisUnitPenunjang, type LayananPenunjang, type OrderPenunjang, type PaketMcu } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { GalatBisnis, dilarang, tidakDitemukan } from '../common/galat';
import { formatTanggal, hariIniRs, hariIso, sekarang, tambahHari, tanggal, waktuRs } from '../common/waktu';
import { AkunService } from '../akun/akun.service';
import { BookingService, JENIS_BERHASIL } from '../booking/booking.service';
import { StatusService } from '../booking/status.service';
import { NotifikasiService } from '../notifikasi/notifikasi.service';
import { PAYMENT, type MetodeBayarAdapter, type PaymentAdapter } from '../integrasi/kontrak';
import { RealtimeGateway } from '../realtime/realtime.gateway';
import { PencatatTugas } from '../integrasi/tugas.service';
import { simpanBerkas, tandaiTautan } from './berkas';

type Tx = Prisma.TransactionClient;
type Sumber = 'APP' | 'WEB' | 'LOKET';

/** Awalan nomor antrean per unit (LB-012, RO-004, ...). */
export const AWALAN_UNIT: Record<string, string> = { LAB: 'LB', 'RAD-RO': 'RO', 'RAD-USG': 'US', 'RAD-CT': 'CT', HD: 'HD', MCU: 'MC', REHAB: 'RM' };
const JENIS_BOOKING: Record<JenisUnitPenunjang, JenisBooking> = { LAB: 'LAB', RADIOLOGI: 'RADIOLOGI', HD: 'HD', MCU: 'MCU', REHAB: 'REHAB' };
/** Shift HD → jam mulai slot unit HD (3 shift × 5 jam mulai 06.00). */
export const JAM_SHIFT_HD = { PAGI: '06:00', SIANG: '11:00', SORE: '16:00' } as const;
const MENIT_BAYAR = 30;
/** CT dengan kontras butuh hasil fungsi ginjal paling lama 90 hari (docs/03 §6). */
const HARI_SYARAT_GINJAL = 90;

const jamWib = (d: Date) =>
  new Intl.DateTimeFormat('id-ID', { timeZone: 'Asia/Jakarta', hour: '2-digit', minute: '2-digit', hour12: false }).format(d).replace(':', '.');
const rupiah = (n: number) => `Rp${n.toLocaleString('id-ID')}`;

@Injectable()
export class PenunjangService {
  private readonly log = new Logger('Penunjang');

  constructor(
    private readonly prisma: PrismaService,
    private readonly akun: AkunService,
    private readonly booking: BookingService,
    private readonly status: StatusService,
    private readonly notifikasi: NotifikasiService,
    private readonly realtime: RealtimeGateway,
    @Inject(PAYMENT) private readonly payment: PaymentAdapter,
    private readonly tugas: PencatatTugas,
  ) {}

  // ───────────────────────── Katalog & slot ─────────────────────────

  async katalog() {
    const [unit, paket] = await Promise.all([
      this.prisma.unitPenunjang.findMany({ where: { aktif: true }, include: { layanan: { where: { aktif: true }, orderBy: { nama: 'asc' } } }, orderBy: { urutan: 'asc' } }),
      this.prisma.paketMcu.findMany({ where: { aktif: true }, include: { item: { orderBy: { urutan: 'asc' } } }, orderBy: { urutan: 'asc' } }),
    ]);
    return {
      unit: unit.map((u) => ({
        kode: u.kode,
        nama: u.nama,
        jenis: u.jenis,
        modalitas: u.modalitas,
        lokasi: u.lokasi,
        jamBuka: u.jamBuka,
        jamTutup: u.jamTutup,
        durasiSlotMenit: u.durasiSlotMenit,
        tanpaSlotJam: u.tanpaSlotJam,
        layanan: u.layanan.map((l) => ({
          kode: l.kode,
          nama: l.nama,
          kategori: l.kategori,
          harga: l.harga,
          butuhPengantar: l.butuhPengantar,
          puasaJam: l.lamaPuasaJam,
          persiapan: l.persiapan,
          durasiMenit: l.durasiMenit,
          estimasiHasil: l.estimasiHasil,
          syaratGinjal: l.kode.endsWith('-K'),
        })),
      })),
      paketMcu: paket.map((p) => ({ kode: p.kode, nama: p.nama, deskripsi: p.deskripsi, harga: p.harga, persiapan: p.persiapan, item: p.item.map((i) => i.nama) })),
    };
  }

  async slot(unitKode: string, dari?: string, sampai?: string) {
    const unit = await this.ambilUnit(unitKode);
    const awal = dari ? tanggal(dari) : hariIniRs();
    const akhir = sampai ? tanggal(sampai) : tambahHari(awal, 13);
    const kini = sekarang();
    const slot = await this.prisma.slotPenunjang.findMany({
      where: { unitId: unit.id, tanggal: { gte: awal, lte: akhir } },
      orderBy: [{ tanggal: 'asc' }, { jamMulai: 'asc' }],
    });
    return {
      unit: { kode: unit.kode, nama: unit.nama, jenis: unit.jenis, lokasi: unit.lokasi, tanpaSlotJam: unit.tanpaSlotJam, durasiSlotMenit: unit.durasiSlotMenit },
      slot: slot.map((s) => {
        // Lab tanpa jam: masih bisa dipesan selama lab belum tutup; slot berjam: sebelum jam mulai.
        const batas = waktuRs(s.tanggal, unit.tanpaSlotJam ? s.jamSelesai : s.jamMulai);
        const sisa = Math.max(0, s.kapasitas - s.terpakai);
        const lewat = batas <= kini;
        return {
          id: s.id,
          tanggal: formatTanggal(s.tanggal),
          hari: NAMA_HARI[hariIso(s.tanggal)],
          jamMulai: s.jamMulai,
          jamSelesai: s.jamSelesai,
          sisa,
          kapasitas: s.kapasitas,
          bisaDipesan: s.status === 'BUKA' && sisa > 0 && !lewat,
          alasan: s.status === 'TUTUP' ? 'Unit tutup' : lewat ? 'Sudah lewat' : sisa === 0 ? 'Penuh' : null,
        };
      }),
    };
  }

  // ───────────────────────── Booking penunjang ─────────────────────────

  async buat(akunId: string, d: BuatBookingPenunjang, sumber: Sumber) {
    const pasien = await this.akun.pastikanMilik(akunId, d.pasienId);
    const unit = await this.ambilUnit(d.unit);
    const slot = await this.prisma.slotPenunjang.findUnique({ where: { id: d.slotId } });
    if (!slot || slot.unitId !== unit.id) throw new GalatBisnis('SLOT_TIDAK_VALID', 'Jadwal yang dipilih bukan milik unit ini.');
    if (unit.jenis === 'HD' || unit.jenis === 'REHAB') {
      throw new GalatBisnis('PAKAI_JADWAL_RUTIN', 'Hemodialisa dan rehab memakai jadwal rutin dari dokter. Buka menu Terapi saya.');
    }

    // Pemeriksaan yang dipilih
    let total = 0;
    let paket: PaketMcu | null = null;
    let layanan: LayananPenunjang[] = [];
    if (unit.jenis === 'MCU') {
      if (!d.paketMcu) throw new GalatBisnis('PAKET_WAJIB', 'Pilih paket MCU.');
      paket = await this.prisma.paketMcu.findUnique({ where: { kode: d.paketMcu } });
      if (!paket || !paket.aktif) throw tidakDitemukan('Paket MCU');
      total = paket.harga;
    } else {
      layanan = await this.prisma.layananPenunjang.findMany({ where: { kode: { in: d.layanan }, unitId: unit.id, aktif: true } });
      if (layanan.length !== new Set(d.layanan).size) throw new GalatBisnis('LAYANAN_TIDAK_VALID', `Ada pemeriksaan yang tidak tersedia di ${unit.nama}.`);
      total = layanan.reduce((a, l) => a + l.harga, 0);
    }

    // Pengantar dokter (radiologi selalu; lab untuk pemeriksaan tertentu)
    const butuhPengantar = unit.jenis === 'RADIOLOGI' || layanan.some((l) => l.butuhPengantar);
    let order: OrderPenunjang | null = null;
    if (d.orderId) {
      order = await this.prisma.orderPenunjang.findUnique({ where: { id: d.orderId } });
      if (!order || order.pasienId !== pasien.id || order.status !== 'BELUM_DIJADWALKAN') throw new GalatBisnis('ORDER_TIDAK_VALID', 'Order dokter tidak ditemukan atau sudah dijadwalkan.');
      if (!layanan.some((l) => l.id === order!.layananId)) throw new GalatBisnis('ORDER_TIDAK_COCOK', 'Pemeriksaan yang dipilih tidak sesuai dengan order dokter.');
    }
    if (d.dokumenPengantarId) {
      const dok = await this.prisma.dokumen.findUnique({ where: { id: d.dokumenPengantarId } });
      if (!dok || dok.pasienId !== pasien.id || dok.jenis !== 'PENGANTAR') throw new GalatBisnis('PENGANTAR_TIDAK_VALID', 'Foto surat pengantar tidak ditemukan.');
    }
    if (butuhPengantar && !order && !d.dokumenPengantarId) {
      throw new GalatBisnis('PENGANTAR_WAJIB', 'Pemeriksaan ini memerlukan surat pengantar dokter. Pilih order dokter Firdaus atau foto surat pengantar.', 422, {
        layanan: layanan.filter((l) => l.butuhPengantar || unit.jenis === 'RADIOLOGI').map((l) => l.kode),
      });
    }

    // CT dengan kontras: wajib hasil fungsi ginjal terbaru
    if (layanan.some((l) => l.kode.endsWith('-K'))) {
      const ginjal = await this.hasilGinjalTerakhir(pasien.id);
      if (!ginjal) {
        throw new GalatBisnis(
          'SYARAT_FUNGSI_GINJAL',
          `CT dengan kontras memerlukan hasil ureum & kreatinin dalam ${HARI_SYARAT_GINJAL} hari terakhir. Periksa fungsi ginjal di laboratorium terlebih dahulu.`,
          422,
          { saran: 'LAB-GINJAL' },
        );
      }
    }

    // Penjamin: MCU wajib bayar di muka (umum/perusahaan); BPJS hanya lewat order dokter Firdaus.
    const penjamin = await this.prisma.penjamin.findUnique({ where: { kode: d.penjamin.toUpperCase() } });
    if (!penjamin || !penjamin.aktif) throw new GalatBisnis('PENJAMIN_TIDAK_VALID', 'Penjamin tidak dikenal.');
    if (penjamin.jenis === 'BPJS' && !order) {
      throw new GalatBisnis('BPJS_BUTUH_ORDER', 'Pemeriksaan penunjang dengan BPJS hanya dari order dokter Firdaus. Tanpa order, pilih penjamin umum.', 422, { saran: 'UMUM' });
    }
    const bayarDiMuka = unit.jenis === 'MCU';
    if (bayarDiMuka && penjamin.jenis !== 'UMUM') throw new GalatBisnis('MCU_BAYAR_DI_MUKA', 'MCU perorangan dibayar di muka. Pilih penjamin umum.');

    const b = await this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM pasien WHERE id = ${pasien.id}::uuid FOR UPDATE`;
      const aktif = await tx.booking.findFirst({
        where: { pasienId: pasien.id, tanggal: slot.tanggal, status: { in: ['MENUNGGU_BAYAR', 'TERJADWAL', 'CHECK_IN', 'DIPANGGIL', 'DILAYANI'] }, slotPenunjang: { unitId: unit.id } },
      });
      if (aktif) {
        throw new GalatBisnis('SUDAH_TERDAFTAR', `Pasien sudah terdaftar di ${unit.nama} pada tanggal ini (${aktif.kodeBooking}).`, HttpStatus.CONFLICT, { kodeBooking: aktif.kodeBooking });
      }
      const baru = await this.pesanSlotDalamTx(tx, {
        unit,
        slotId: slot.id,
        pasienId: pasien.id,
        akunId,
        penjaminId: penjamin.id,
        sumber,
        status: bayarDiMuka ? 'MENUNGGU_BAYAR' : 'TERJADWAL',
        total,
        paketMcuId: paket?.id,
        layanan: layanan.map((l) => ({ id: l.id, harga: l.harga })),
        keluhan: d.keluhan,
      });
      if (order) await tx.orderPenunjang.update({ where: { id: order.id }, data: { status: 'DIJADWALKAN', bookingTujuanId: baru.id } });
      if (d.dokumenPengantarId) await tx.dokumen.update({ where: { id: d.dokumenPengantarId }, data: { bookingId: baru.id, catatan: d.dokterPengirim ? `Dokter pengirim: ${d.dokterPengirim}` : undefined } });
      if (bayarDiMuka) {
        await tx.pembayaran.create({ data: { bookingId: baru.id, jumlah: total, kedaluwarsaPada: new Date(sekarang().getTime() + MENIT_BAYAR * 60_000) } });
      }
      return baru;
    });

    await this.setelahDipesan(b.kodeBooking);
    return this.booking.detailUntukAkun(akunId, b.kodeBooking);
  }

  /** Pesan satu slot penunjang di dalam transaksi (dipakai booking online, HD rutin, dan sesi rehab). */
  async pesanSlotDalamTx(
    tx: Tx,
    p: {
      unit: { id: string; kode: string; jenis: JenisUnitPenunjang; nama: string };
      slotId: string;
      pasienId: string;
      akunId: string | null;
      penjaminId: string;
      sumber: Sumber;
      status: 'TERJADWAL' | 'MENUNGGU_BAYAR';
      total: number;
      paketMcuId?: string;
      layanan: { id: string; harga: number }[];
      keluhan?: string;
      paketTerapiId?: string;
      sesiKe?: number;
      abaikanWaktu?: boolean;
    },
  ) {
    await tx.$queryRaw`SELECT id FROM unit_penunjang WHERE id = ${p.unit.id}::uuid FOR UPDATE`;
    await tx.$queryRaw`SELECT id FROM slot_penunjang WHERE id = ${p.slotId}::uuid FOR UPDATE`;
    const slot = await tx.slotPenunjang.findUniqueOrThrow({ where: { id: p.slotId } });
    const unit = await tx.unitPenunjang.findUniqueOrThrow({ where: { id: p.unit.id } });
    if (slot.status !== 'BUKA' || slot.terpakai >= slot.kapasitas) {
      throw new GalatBisnis('SLOT_PENUH', `Jadwal ${formatTanggalPanjang(formatTanggal(slot.tanggal))} pukul ${slot.jamMulai.replace(':', '.')} sudah penuh. Pilih jam lain.`, HttpStatus.CONFLICT);
    }
    if (!p.abaikanWaktu && waktuRs(slot.tanggal, unit.tanpaSlotJam ? slot.jamSelesai : slot.jamMulai) <= sekarang()) {
      throw new GalatBisnis('SLOT_LEWAT', 'Jam yang dipilih sudah lewat. Pilih jam lain.');
    }
    const terpakai = slot.terpakai + 1;
    await tx.slotPenunjang.update({ where: { id: slot.id }, data: { terpakai, ...(terpakai >= slot.kapasitas ? { status: 'PENUH' as const } : {}) } });
    const urutan = (await tx.booking.count({ where: { slotPenunjang: { unitId: unit.id, tanggal: slot.tanggal } } })) + 1;
    const b = await tx.booking.create({
      data: {
        kodeBooking: buatKodeBooking(),
        pasienId: p.pasienId,
        akunId: p.akunId,
        jenis: JENIS_BOOKING[unit.jenis],
        slotPenunjangId: slot.id,
        tanggal: slot.tanggal,
        paketMcuId: p.paketMcuId,
        penjaminId: p.penjaminId,
        nomorAntrean: `${AWALAN_UNIT[unit.kode] ?? unit.kode.slice(0, 2)}-${String(urutan).padStart(3, '0')}`,
        urutan,
        urutanPanggil: urutan * 10,
        estimasiDilayani: waktuRs(slot.tanggal, slot.jamMulai),
        status: p.status,
        sumber: p.sumber,
        keluhan: p.keluhan,
        totalBiaya: p.total,
        paketTerapiId: p.paketTerapiId,
        sesiKe: p.sesiKe,
        item: { create: p.layanan.map((l) => ({ layananId: l.id, harga: l.harga })) },
        dibuatPada: sekarang(),
      },
    });
    await tx.riwayatStatus.create({ data: { bookingId: b.id, dari: null, ke: p.status, olehAkunId: p.akunId, catatan: `Daftar via ${p.sumber}`, waktu: sekarang() } });
    return b;
  }

  private async setelahDipesan(kode: string) {
    const b = await this.prisma.booking.findUniqueOrThrow({
      where: { kodeBooking: kode },
      include: { pasien: true, slotPenunjang: { include: { unit: true } }, item: { include: { layanan: true } }, paketMcu: true, pembayaran: true },
    });
    const unit = b.slotPenunjang!.unit;
    this.realtime.siarkan([`unit:${unit.jenis}`, 'admin'], 'penunjang', { kodeBooking: b.kodeBooking, unit: unit.kode, status: b.status });
    const layanan = b.paketMcu?.nama ?? b.item.map((i) => i.layanan.nama).join(', ');
    if (b.status === 'MENUNGGU_BAYAR') {
      await this.notifikasi.kirim({
        kode: 'MENUNGGU_BAYAR',
        akunId: b.akunId,
        bookingId: b.id,
        variabel: { nama: b.pasien.nama, jumlah: rupiah(b.pembayaran!.jumlah), layanan, batas_bayar: jamWib(b.pembayaran!.kedaluwarsaPada), kode_booking: b.kodeBooking },
      });
    } else {
      await this.kabariTerdaftar(b.id);
    }
  }

  private async kabariTerdaftar(bookingId: string) {
    const b = await this.prisma.booking.findUniqueOrThrow({
      where: { id: bookingId },
      include: { pasien: true, slotPenunjang: { include: { unit: true } }, item: { include: { layanan: true } }, paketMcu: true },
    });
    const unit = b.slotPenunjang!.unit;
    const puasa = Math.max(0, ...b.item.map((i) => i.layanan.lamaPuasaJam ?? 0));
    const persiapan =
      b.paketMcu?.persiapan ??
      (puasa ? `Puasa ${puasa} jam sebelum pemeriksaan, boleh minum air putih.` : b.item.map((i) => i.layanan.persiapan).find(Boolean) ?? '');
    await this.notifikasi.kirim({
      kode: 'BOOKING_PENUNJANG',
      akunId: b.akunId,
      bookingId: b.id,
      variabel: {
        nama: b.pasien.nama,
        layanan: b.paketMcu?.nama ?? b.item.map((i) => i.layanan.nama).join(', '),
        tanggal: formatTanggalPanjang(formatTanggal(b.tanggal)),
        jam: unit.tanpaSlotJam ? `${b.slotPenunjang!.jamMulai.replace(':', '.')}–${b.slotPenunjang!.jamSelesai.replace(':', '.')}` : b.slotPenunjang!.jamMulai.replace(':', '.'),
        kode_booking: b.kodeBooking,
        nomor_antrean: b.nomorAntrean,
        lokasi: unit.lokasi,
        persiapan,
      },
    });
  }

  private async hasilGinjalTerakhir(pasienId: string) {
    return this.prisma.hasilPenunjang.findFirst({
      where: {
        status: 'TERVALIDASI',
        terbitPada: { gte: tambahHari(hariIniRs(), -HARI_SYARAT_GINJAL) },
        booking: { pasienId, OR: [{ item: { some: { layanan: { kode: 'LAB-GINJAL' } } } }, { paketMcu: { item: { some: { layanan: { kode: 'LAB-GINJAL' } } } } }] },
      },
      orderBy: { terbitPada: 'desc' },
    });
  }

  /** Untuk layar CT kontras: apakah syarat fungsi ginjal pasien sudah terpenuhi. */
  async syaratGinjal(akunId: string, pasienId: string) {
    await this.akun.pastikanMilik(akunId, pasienId);
    const h = await this.hasilGinjalTerakhir(pasienId);
    if (!h) return { terpenuhi: false, hariBerlaku: HARI_SYARAT_GINJAL, hasil: null };
    const nilai = (Array.isArray(h.nilai) ? h.nilai : []) as { nama: string; hasil: string; satuan?: string; tanda?: string | null }[];
    return {
      terpenuhi: true,
      hariBerlaku: HARI_SYARAT_GINJAL,
      hasil: { nomor: h.nomor, terbit: formatTanggal(hariIniRs(h.terbitPada!)), nilai: nilai.filter((n) => /ureum|kreatinin/i.test(n.nama)) },
    };
  }

  // ───────────────────────── Pembayaran (simulasi) ─────────────────────────

  async bayar(akunId: string, kode: string, metode: MetodeBayarAdapter) {
    const b = await this.bookingAkun(akunId, kode);
    if (b.status !== 'MENUNGGU_BAYAR' || !b.pembayaran || b.pembayaran.status !== 'MENUNGGU') throw new GalatBisnis('TIDAK_PERLU_BAYAR', 'Booking ini tidak sedang menunggu pembayaran.');
    if (b.pembayaran.kedaluwarsaPada <= sekarang()) throw new GalatBisnis('BAYAR_KEDALUWARSA', 'Batas waktu pembayaran sudah lewat. Silakan daftar ulang.');
    const t = await this.payment.buatTagihan({ kodeBooking: b.kodeBooking, jumlah: b.pembayaran.jumlah, metode, kedaluwarsa: b.pembayaran.kedaluwarsaPada, nama: b.pasien.nama });
    await this.prisma.pembayaran.update({ where: { id: b.pembayaran.id }, data: { metode, referensi: t.referensi, kodeBayar: t.kodeBayar } });
    return this.booking.detailUntukAkun(akunId, b.kodeBooking);
  }

  /** Mode demo: tombol "Saya sudah membayar" menandai tagihan lunas (di produksi lewat webhook penyedia). */
  async lunasSimulasi(akunId: string, kode: string) {
    const b = await this.bookingAkun(akunId, kode);
    if (b.status !== 'MENUNGGU_BAYAR' || !b.pembayaran?.referensi) throw new GalatBisnis('BELUM_ADA_TAGIHAN', 'Pilih metode pembayaran terlebih dahulu.');
    await this.prisma.$transaction(async (tx) => {
      await tx.pembayaran.update({ where: { id: b.pembayaran!.id }, data: { status: 'BERHASIL', dibayarPada: sekarang() } });
      await this.status.ubahDalamTx(tx, b, 'TERJADWAL', { akunId, catatan: `Lunas via ${b.pembayaran!.metode}` });
    });
    await this.notifikasi.kirim({ kode: 'PEMBAYARAN_BERHASIL', akunId: b.akunId, bookingId: b.id, variabel: { jumlah: rupiah(b.pembayaran.jumlah), kode_booking: b.kodeBooking } });
    await this.kabariTerdaftar(b.id);
    this.realtime.siarkan([`unit:${b.slotPenunjang!.unit.jenis}`, 'admin', `booking:${b.kodeBooking}`], 'penunjang', { kodeBooking: b.kodeBooking, status: 'TERJADWAL' });
    return this.booking.detailUntukAkun(akunId, b.kodeBooking);
  }

  /** Tagihan yang lewat batas waktu: booking kedaluwarsa, slot dilepas. */
  @Cron(CronExpression.EVERY_MINUTE)
  async jadwalTagihan() {
    await this.tugas.jalankan('tagihan', async () => {
      const n = await this.tutupTagihanKedaluwarsa();
      return [`${n} tagihan kedaluwarsa ditutup`, n > 0];
    });
  }

  async tutupTagihanKedaluwarsa() {
    const lewat = await this.prisma.booking.findMany({
      where: { status: 'MENUNGGU_BAYAR', pembayaran: { status: 'MENUNGGU', kedaluwarsaPada: { lt: sekarang() } } },
      include: { pembayaran: true, pasien: true, paketMcu: true, item: { include: { layanan: true } } },
    });
    for (const b of lewat) {
      try {
        await this.prisma.$transaction(async (tx) => {
          await this.status.ubahDalamTx(tx, b, 'KEDALUWARSA', { catatan: 'Otomatis: batas bayar lewat' });
          await tx.pembayaran.update({ where: { id: b.pembayaran!.id }, data: { status: 'KEDALUWARSA' } });
          if (b.slotPenunjangId) await this.booking.lepasSlotDalamTx(tx, b.slotPenunjangId);
        });
        await this.notifikasi.kirim({
          kode: 'BAYAR_KEDALUWARSA',
          akunId: b.akunId,
          bookingId: b.id,
          variabel: {
            nama: b.pasien.nama,
            layanan: b.paketMcu?.nama ?? b.item.map((i) => i.layanan.nama).join(', '),
            kode_booking: b.kodeBooking,
            batas_bayar: jamWib(b.pembayaran!.kedaluwarsaPada),
          },
        });
      } catch (e) {
        this.log.warn(`Tagihan ${b.kodeBooking} gagal ditutup: ${e instanceof Error ? e.message : e}`);
      }
    }
    return lewat.length;
  }

  // ───────────────────────── Pengantar & order ─────────────────────────

  async orderSaya(akunId: string) {
    const pasienId = await this.pasienAkun(akunId);
    const order = await this.prisma.orderPenunjang.findMany({
      where: { pasienId: { in: pasienId }, status: 'BELUM_DIJADWALKAN' },
      include: { layanan: { include: { unit: true } }, dokter: true, pasien: true, bookingAsal: { include: { sesiPraktik: { include: { jadwal: { include: { poli: true } } } } } } },
      orderBy: { dibuatPada: 'desc' },
    });
    return order.map((o) => ({
      id: o.id,
      pasien: { id: o.pasien.id, nama: o.pasien.nama },
      layanan: { kode: o.layanan.kode, nama: o.layanan.nama },
      unit: { kode: o.layanan.unit.kode, nama: o.layanan.unit.nama, jenis: o.layanan.unit.jenis },
      dokter: o.dokter.nama,
      poli: o.bookingAsal?.sesiPraktik?.jadwal.poli.nama ?? null,
      catatanKlinis: o.catatanKlinis,
      tanggal: formatTanggal(hariIniRs(o.dibuatPada)),
    }));
  }

  async unggahPengantar(akunId: string, pasienId: string, berkas: Express.Multer.File | undefined) {
    await this.akun.pastikanMilik(akunId, pasienId);
    if (!berkas) throw new GalatBisnis('BERKAS_WAJIB', 'Pilih foto surat pengantar.');
    if (!/^image\/(jpeg|png|webp|heic)$|^application\/pdf$/.test(berkas.mimetype)) throw new GalatBisnis('BERKAS_TIDAK_DIDUKUNG', 'Unggah foto (JPG/PNG) atau PDF.');
    if (berkas.size > 8 * 1024 * 1024) throw new GalatBisnis('BERKAS_TERLALU_BESAR', 'Ukuran berkas maksimal 8 MB.');
    const lokasi = await simpanBerkas('pengantar', berkas.originalname, berkas.buffer);
    const dok = await this.prisma.dokumen.create({
      data: { pasienId, jenis: 'PENGANTAR', namaFile: berkas.originalname.slice(0, 120), lokasi, mime: berkas.mimetype, ukuran: berkas.size },
    });
    return { id: dok.id, namaFile: dok.namaFile, status: dok.status };
  }

  // ───────────────────────── Hemodialisa ─────────────────────────

  async hdSaya(akunId: string) {
    const pasienId = await this.pasienAkun(akunId);
    const jadwal = await this.prisma.jadwalHd.findMany({ where: { pasienId: { in: pasienId }, aktif: true }, include: { pasien: true } });
    const hariIni = hariIniRs();
    const awalBulan = tanggal(formatTanggal(hariIni).slice(0, 8) + '01');
    return Promise.all(
      jadwal.map(async (j) => {
        const booking = await this.prisma.booking.findMany({
          where: { pasienId: j.pasienId, jenis: 'HD', tanggal: { gte: awalBulan }, status: { notIn: ['DIBATALKAN'] } },
          include: { slotPenunjang: { include: { unit: true } }, permintaanTukar: { where: { status: 'MENUNGGU' }, include: { slotTujuan: true } } },
          orderBy: { tanggal: 'asc' },
        });
        const bulanIni = booking.filter((b) => b.tanggal.getUTCMonth() === hariIni.getUTCMonth());
        const mendatang = booking.filter((b) => b.tanggal >= hariIni && ['TERJADWAL', 'CHECK_IN'].includes(b.status));
        return {
          pasien: { id: j.pasien.id, nama: j.pasien.nama },
          hari: j.hari,
          namaHari: j.hari.map((h) => NAMA_HARI[h]),
          shift: j.shift,
          jamShift: JAM_SHIFT_HD[j.shift],
          mesin: j.mesin,
          lokasi: booking[0]?.slotPenunjang?.unit.lokasi ?? null,
          bulanIni: { selesai: bulanIni.filter((b) => b.status === 'SELESAI').length, total: bulanIni.length },
          mendatang: mendatang.slice(0, 4).map((b) => ({
            kodeBooking: b.kodeBooking,
            tanggal: formatTanggal(b.tanggal),
            hari: NAMA_HARI[hariIso(b.tanggal)],
            jam: b.slotPenunjang!.jamMulai,
            status: b.status,
            dikonfirmasiPada: b.dikonfirmasiPada,
            tukar: b.permintaanTukar[0]
              ? { tanggal: formatTanggal(b.permintaanTukar[0].slotTujuan.tanggal), jam: b.permintaanTukar[0].slotTujuan.jamMulai, status: b.permintaanTukar[0].status }
              : null,
          })),
        };
      }),
    );
  }

  async konfirmasiHadir(akunId: string, kode: string) {
    const b = await this.bookingAkun(akunId, kode);
    if (b.jenis !== 'HD' || b.status !== 'TERJADWAL') throw new GalatBisnis('TIDAK_BISA_KONFIRMASI', 'Hanya jadwal HD yang akan datang yang bisa dikonfirmasi.');
    await this.prisma.booking.update({ where: { id: b.id }, data: { dikonfirmasiPada: sekarang() } });
    this.realtime.siarkan(['unit:HD', 'admin'], 'penunjang', { kodeBooking: b.kodeBooking, status: b.status });
    return { kodeBooking: b.kodeBooking, dikonfirmasiPada: sekarang() };
  }

  async ajukanTukar(akunId: string, kode: string, slotId: string, alasan?: string) {
    const b = await this.bookingAkun(akunId, kode);
    if (b.jenis !== 'HD' || b.status !== 'TERJADWAL') throw new GalatBisnis('TIDAK_BISA_TUKAR', 'Hanya jadwal HD yang akan datang yang bisa ditukar.');
    const slot = await this.prisma.slotPenunjang.findUnique({ where: { id: slotId }, include: { unit: true } });
    if (!slot || slot.unit.jenis !== 'HD') throw new GalatBisnis('SLOT_TIDAK_VALID', 'Pilih jadwal di unit hemodialisa.');
    if (slot.id === b.slotPenunjangId) throw new GalatBisnis('SLOT_SAMA', 'Pilih jadwal yang berbeda.');
    if (slot.status !== 'BUKA' || slot.terpakai >= slot.kapasitas) throw new GalatBisnis('SLOT_PENUH', 'Shift tersebut sudah penuh. Pilih shift lain.');
    if (await this.prisma.permintaanTukar.findFirst({ where: { bookingId: b.id, status: 'MENUNGGU' } })) {
      throw new GalatBisnis('SUDAH_DIAJUKAN', 'Permintaan tukar untuk jadwal ini sedang diproses petugas HD.');
    }
    await this.prisma.permintaanTukar.create({ data: { bookingId: b.id, slotTujuanId: slot.id, alasan } });
    this.realtime.siarkan(['unit:HD', 'admin'], 'penunjang', { kodeBooking: b.kodeBooking, status: b.status });
    return this.hdSaya(akunId);
  }

  // ───────────────────────── Rehab medik ─────────────────────────

  async terapiSaya(akunId: string) {
    const pasienId = await this.pasienAkun(akunId);
    const paket = await this.prisma.paketTerapi.findMany({
      where: { pasienId: { in: pasienId } },
      include: { pasien: true, layanan: { include: { unit: true } }, dokter: true, sesi: { where: { status: { notIn: ['DIBATALKAN', 'KEDALUWARSA'] } }, include: { slotPenunjang: true }, orderBy: { sesiKe: 'asc' } } },
      orderBy: { dibuatPada: 'desc' },
    });
    return paket.map((p) => ({
      id: p.id,
      pasien: { id: p.pasien.id, nama: p.pasien.nama },
      layanan: { kode: p.layanan.kode, nama: p.layanan.nama, durasiMenit: p.layanan.durasiMenit },
      unit: { kode: p.layanan.unit.kode, lokasi: p.layanan.unit.lokasi },
      dokter: p.dokter?.nama ?? null,
      jumlahSesi: p.jumlahSesi,
      selesai: p.sesi.filter((s) => s.status === 'SELESAI').length,
      berlakuSampai: p.berlakuSampai ? formatTanggal(p.berlakuSampai) : null,
      sesi: p.sesi.map((s) => ({ sesiKe: s.sesiKe, kodeBooking: s.kodeBooking, tanggal: formatTanggal(s.tanggal), jam: s.slotPenunjang?.jamMulai ?? null, status: s.status })),
    }));
  }

  async pilihSesiTerapi(akunId: string, paketId: string, slotId: string) {
    const pasienId = await this.pasienAkun(akunId);
    const paket = await this.prisma.paketTerapi.findUnique({ where: { id: paketId }, include: { layanan: { include: { unit: true } }, sesi: { where: { status: { notIn: ['DIBATALKAN', 'KEDALUWARSA', 'TIDAK_HADIR'] } } } } });
    if (!paket || !pasienId.includes(paket.pasienId)) throw tidakDitemukan('Paket terapi');
    if (paket.sesi.length >= paket.jumlahSesi) throw new GalatBisnis('SESI_HABIS', `Semua ${paket.jumlahSesi} sesi sudah dijadwalkan.`);
    if (paket.berlakuSampai && paket.berlakuSampai < hariIniRs()) throw new GalatBisnis('PAKET_KEDALUWARSA', 'Rujukan terapi sudah tidak berlaku. Kontrol ke dokter rehab medik.');
    const slot = await this.prisma.slotPenunjang.findUnique({ where: { id: slotId } });
    if (!slot || slot.unitId !== paket.layanan.unitId) throw new GalatBisnis('SLOT_TIDAK_VALID', 'Pilih jadwal di unit rehab medik.');
    const umum = await this.prisma.penjamin.findUniqueOrThrow({ where: { kode: 'UMUM' } });
    const sesiKe = Math.max(0, ...paket.sesi.map((s) => s.sesiKe ?? 0)) + 1;
    const b = await this.prisma.$transaction((tx) =>
      this.pesanSlotDalamTx(tx, {
        unit: paket.layanan.unit,
        slotId,
        pasienId: paket.pasienId,
        akunId,
        penjaminId: umum.id,
        sumber: 'APP',
        status: 'TERJADWAL',
        total: paket.layanan.harga,
        layanan: [{ id: paket.layanan.id, harga: paket.layanan.harga }],
        paketTerapiId: paket.id,
        sesiKe,
      }),
    );
    await this.kabariTerdaftar(b.id);
    this.realtime.siarkan(['unit:REHAB', 'admin'], 'penunjang', { kodeBooking: b.kodeBooking, status: b.status });
    return this.booking.detailUntukAkun(akunId, b.kodeBooking);
  }

  // ───────────────────────── Hasil ─────────────────────────

  /** Daftar pemeriksaan yang menghasilkan hasil, lengkap dengan jejaknya. */
  async hasilSaya(akunId: string) {
    const pasienId = await this.pasienAkun(akunId);
    const daftar = await this.booking.daftarUntukPasien(pasienId, { jenis: [...JENIS_BERHASIL], kecualiStatus: ['DIBATALKAN', 'KEDALUWARSA', 'MENUNGGU_BAYAR', 'TIDAK_HADIR'] });
    return daftar.map((b) => {
      const tahap = (b.jejak ?? []).filter((j) => j.waktu).length;
      return {
        kodeBooking: b.kodeBooking,
        jenis: b.jenis,
        pasien: b.pasien,
        judul: b.hasil?.judul ?? b.penunjang?.nama ?? b.jenis,
        nomorHasil: b.hasil?.nomor ?? null,
        unit: b.penunjang?.unit.nama ?? null,
        tanggal: b.tanggal,
        tahap,
        labelTahap: tahap >= 5 ? 'terbit' : tahap === 4 ? 'divalidasi' : tahap >= 2 ? 'diproses' : 'terjadwal',
        hasilId: b.hasilId,
      };
    });
  }

  async hasilDetail(akunId: string, id: string) {
    const h = await this.prisma.hasilPenunjang.findUnique({
      where: { id },
      include: { booking: { include: { pasien: true, item: { include: { layanan: true } }, paketMcu: true, slotPenunjang: { include: { unit: true } } } } },
    });
    if (!h) throw tidakDitemukan('Hasil');
    const pasienId = await this.pasienAkun(akunId);
    if (!pasienId.includes(h.booking.pasienId)) throw dilarang('Hasil ini bukan milik pasien di akun Anda.');
    if (h.status !== 'TERVALIDASI') throw new GalatBisnis('HASIL_BELUM_TERBIT', 'Hasil belum divalidasi dokter.', HttpStatus.FORBIDDEN);
    const petugas = await this.prisma.petugas.findMany({ where: { id: { in: [h.diunggahOleh, h.divalidasiOleh].filter(Boolean) as string[] } } });
    const nama = (pid: string | null) => petugas.find((p) => p.id === pid)?.nama ?? null;
    return {
      id: h.id,
      nomor: h.nomor,
      judul: h.judul,
      kodeBooking: h.booking.kodeBooking,
      jenis: h.booking.jenis,
      pasien: { nama: h.booking.pasien.nama },
      unit: h.booking.slotPenunjang?.unit.nama ?? null,
      tanggalPemeriksaan: formatTanggal(h.booking.tanggal),
      nilai: Array.isArray(h.nilai) ? h.nilai : [],
      kesan: h.kesan,
      catatanDokter: h.catatanDokter,
      diunggahOleh: nama(h.diunggahOleh),
      divalidasiOleh: nama(h.divalidasiOleh),
      divalidasiPada: h.divalidasiPada,
      terbitPada: h.terbitPada,
      namaFile: h.namaFile,
    };
  }

  async tautanHasil(akunId: string, id: string) {
    await this.hasilDetail(akunId, id);
    return { url: `/berkas/hasil/${id}?t=${tandaiTautan(id)}` };
  }

  // ───────────────────────── Bantuan ─────────────────────────

  async ambilUnit(kode: string) {
    const unit = await this.prisma.unitPenunjang.findUnique({ where: { kode: kode.toUpperCase() } });
    if (!unit || !unit.aktif) throw tidakDitemukan('Unit penunjang');
    return unit;
  }

  private async pasienAkun(akunId: string) {
    return (await this.prisma.akunPasien.findMany({ where: { akunId }, select: { pasienId: true } })).map((p) => p.pasienId);
  }

  private async bookingAkun(akunId: string, kode: string) {
    const b = await this.prisma.booking.findUnique({
      where: { kodeBooking: kode.toUpperCase() },
      include: { pasien: true, pembayaran: true, slotPenunjang: { include: { unit: true } } },
    });
    if (!b) throw tidakDitemukan('Booking');
    if (!(await this.pasienAkun(akunId)).includes(b.pasienId)) throw dilarang('Booking ini bukan milik pasien di akun Anda.');
    return b;
  }
}

/** Ringkas & validasi nilai hasil dari teks JSON (dipakai unggah petugas). */
export function uraiNilai(teks?: string) {
  if (!teks) return [];
  let data: unknown;
  try {
    data = JSON.parse(teks);
  } catch {
    throw new GalatBisnis('NILAI_TIDAK_VALID', 'Format nilai hasil tidak valid.');
  }
  const hasil = NilaiHasilSkema.array().max(60).safeParse(data);
  if (!hasil.success) throw new GalatBisnis('NILAI_TIDAK_VALID', 'Periksa lagi isian nilai hasil: nama dan hasil wajib diisi.');
  return hasil.data;
}

export type { Prisma };
