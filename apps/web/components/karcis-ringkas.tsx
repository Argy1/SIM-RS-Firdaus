import Link from 'next/link';
import type { Booking } from '@/lib/tipe';
import { hariIniWib, jam } from '@/lib/format';
import { Ikon } from './ikon';
import { Karcis, Sobek, StatusChip } from './ui';

/** Karcis kecil di beranda & daftar karcis. */
export function KarcisRingkas({ b, judul }: { b: Booking; judul?: string }) {
  const hariIni = b.tanggal === hariIniWib();
  const a = b.antrean;
  return (
    <Link href={`/karcis/${b.kodeBooking}`} className="block rounded-sm transition-transform duration-200 hover:-translate-y-0.5">
      <Karcis className="!px-5 !pb-6 !pt-5">
        <div className="flex items-center justify-between gap-3">
          <span className="label">{judul ?? (hariIni ? 'Karcis hari ini' : b.hari + ', ' + b.tanggalTeks.split(', ')[1])}</span>
          <StatusChip status={b.status} />
        </div>
        <div className="nomor mt-3 text-[44px]">{b.nomorAntrean ?? b.kodeBooking}</div>
        <div className="mt-1 text-[15px] font-semibold text-tinta-2">
          {b.layanan ? `Poli ${b.layanan.poli.nama}` : (b.penunjang?.nama ?? b.jenis)}
          {b.layanan?.poli.lokasi ? ` · ${b.layanan.poli.lokasi}` : ''}
        </div>
        <div className="text-[15px] text-tinta-2">
          {b.pasien.nama} · {b.layanan?.dokter.nama ?? b.penunjang?.unit.lokasi}
        </div>
        {b.status === 'MENUNGGU_BAYAR' && b.pembayaran && (
          <div className="mt-3 text-[15px] font-bold text-navy-900">Menunggu pembayaran · <span className="num">Rp{b.pembayaran.jumlah.toLocaleString('id-ID')}</span></div>
        )}
        {a?.hariIni && a.sedangDipanggil && b.status !== 'DIPANGGIL' && b.status !== 'DILAYANI' && (
          <div className="mt-3">
            <span className="penanda num">
              Dipanggil {a.sedangDipanggil} · {a.antreanDiDepan === 0 ? 'Anda berikutnya' : `${a.antreanDiDepan} lagi`}
            </span>
          </div>
        )}
        {!hariIni && b.estimasiJam && !b.penunjang?.tanpaSlotJam && (
          <div className="mt-3 text-[15px] text-tinta-2">
            Perkiraan dilayani <b className="num text-tinta">± {jam(b.estimasiJam)}</b>
          </div>
        )}
        <Sobek className="-mx-5 mb-3 mt-4" />
        <div className="flex items-center justify-between text-[15px] font-bold text-navy">
          {b.status === 'MENUNGGU_BAYAR' ? 'Bayar sekarang' : 'Lihat karcis & QR'}
          <Ikon nama="kanan" className="h-5 w-5" />
        </div>
      </Karcis>
    </Link>
  );
}
