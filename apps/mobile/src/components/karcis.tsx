/**
 * Komponen milik aplikasi: status booking, QR kode booking, karcis ringkas,
 * potongan rencana harian, jejak hasil (lima cap), dan cap TERDAFTAR.
 */
import qrcode from 'qrcode-generator';
import { router } from 'expo-router';
import { useMemo } from 'react';
import { View } from 'react-native';
import Svg, { Circle, Path, Rect, Text as SvgText } from 'react-native-svg';
import { hariIniServer } from '@/lib/waktu';
import { jam, jamWib } from '@/lib/format';
import { FONT, useWarna } from '@/lib/tema';
import type { Booking, LangkahJejak, StatusBooking } from '@/lib/tipe';
import { Ikon } from './ikon';
import { Garis, Karcis, Label, Penanda, Potongan, Sobek, Status, Teks } from './ui';

const NADA: Record<StatusBooking, 'navy' | 'wadah' | 'koral' | 'garis' | 'abu'> = {
  MENUNGGU_BAYAR: 'navy',
  TERJADWAL: 'navy',
  CHECK_IN: 'wadah',
  DIPANGGIL: 'koral',
  DILAYANI: 'wadah',
  SELESAI: 'garis',
  DIBATALKAN: 'abu',
  TIDAK_HADIR: 'abu',
  KEDALUWARSA: 'abu',
};
export const LABEL_PASIEN: Record<StatusBooking, string> = {
  MENUNGGU_BAYAR: 'Menunggu bayar',
  TERJADWAL: 'Terjadwal',
  CHECK_IN: 'Sudah check-in',
  DIPANGGIL: 'Giliran Anda',
  DILAYANI: 'Sedang diperiksa',
  SELESAI: 'Selesai',
  DIBATALKAN: 'Dibatalkan',
  TIDAK_HADIR: 'Tidak hadir',
  KEDALUWARSA: 'Kedaluwarsa',
};

export function StatusChip({ status, tengah }: { status: StatusBooking; tengah?: boolean }) {
  return (
    <Status nada={NADA[status]} tengah={tengah}>
      {LABEL_PASIEN[status]}
    </Status>
  );
}

/** QR asli dari kode booking (dipindai kiosk saat check-in). */
export function KodeQr({ isi, ukuran = 140 }: { isi: string; ukuran?: number }) {
  const { d, n } = useMemo(() => {
    const q = qrcode(0, 'M');
    q.addData(isi);
    q.make();
    const n = q.getModuleCount();
    let d = '';
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.isDark(y, x)) d += `M${x} ${y}h1v1h-1z`;
    return { d, n };
  }, [isi]);
  return (
    <View style={{ backgroundColor: '#FFFFFF', padding: 8, alignSelf: 'center', borderRadius: 4 }} accessible accessibilityLabel={`Kode QR untuk ${isi}`}>
      <Svg width={ukuran} height={ukuran} viewBox={`0 0 ${n} ${n}`}>
        <Rect width={n} height={n} fill="#FFFFFF" />
        <Path d={d} fill="#111827" />
      </Svg>
    </View>
  );
}

/** Nama layanan singkat untuk karcis apa pun (poli atau penunjang). */
export const namaLayanan = (b: Booking) => (b.layanan ? `Poli ${b.layanan.poli.nama}` : (b.hasil?.judul ?? b.penunjang?.nama ?? b.jenis));
export const tempatLayanan = (b: Booking) => b.layanan?.poli.lokasi ?? b.penunjang?.unit.lokasi ?? null;
export const jamLayanan = (b: Booking) => (b.layanan ? jam(b.layanan.jamPraktik.split('–')[0] ?? '') : b.penunjang?.jam ? jam(b.penunjang.jam) : b.penunjang ? `Mulai ${jam(b.penunjang.jamBuka)}` : '');

/** Karcis kecil (daftar Karcis & Beranda). */
export function KarcisRingkas({ b }: { b: Booking }) {
  const w = useWarna();
  const hariIni = b.tanggal.slice(0, 10) === hariIniServer();
  const a = b.antrean;
  return (
    <View>
      <Karcis style={{ paddingHorizontal: 18 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
          <Label>{hariIni ? 'Karcis hari ini' : `${b.hari}, ${b.tanggalTeks.split(', ')[1] ?? b.tanggalTeks}`}</Label>
          <StatusChip status={b.status} />
        </View>
        <Teks w={800} s={40} num style={{ marginTop: 8, letterSpacing: -0.8 }}>
          {b.nomorAntrean ?? b.hasil?.nomor ?? b.kodeBooking}
        </Teks>
        <Teks w={600} s={15} c="tinta2">
          {namaLayanan(b)}
          {tempatLayanan(b) ? ` · ${tempatLayanan(b)}` : ''}
        </Teks>
        <Teks s={15} c="tinta2">
          {b.pasien.nama}
          {b.layanan ? ` · ${b.layanan.dokter.nama}` : ''}
        </Teks>
        {b.status === 'MENUNGGU_BAYAR' && b.pembayaran && (
          <Teks w={800} s={15} c="judul" style={{ marginTop: 8 }}>
            Menunggu pembayaran · <Teks w={800} s={15} num c="judul">Rp{b.pembayaran.jumlah.toLocaleString('id-ID')}</Teks>
          </Teks>
        )}
        {a?.hariIni && a.sedangDipanggil && b.status !== 'DIPANGGIL' && b.status !== 'DILAYANI' && (
          <View style={{ marginTop: 10 }}>
            <Penanda>
              Dipanggil {a.sedangDipanggil} · {a.antreanDiDepan === 0 ? 'Anda berikutnya' : `${a.antreanDiDepan} lagi`}
            </Penanda>
          </View>
        )}
        {!hariIni && b.estimasiJam && !b.penunjang?.tanpaSlotJam && (
          <Teks s={15} c="tinta2" style={{ marginTop: 8 }}>
            Perkiraan dilayani <Teks w={700} s={15} num>± {jam(b.estimasiJam)}</Teks>
          </Teks>
        )}
        <Sobek />
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <Teks w={700} s={15} c="primer" onPress={() => router.push(b.status === 'MENUNGGU_BAYAR' ? `/bayar/${b.kodeBooking}` : `/karcis/${b.kodeBooking}`)}>
            {b.status === 'MENUNGGU_BAYAR' ? 'Bayar sekarang' : b.penunjang ? 'Lihat karcis & jejak' : 'Lihat karcis & QR'}
          </Teks>
          <Ikon nama="kanan" ukuran={20} warna={w.primer} />
        </View>
      </Karcis>
    </View>
  );
}

/** Potongan rencana harian (Beranda "Hari ini", daftar Karcis). */
export function PotonganRencana({ b }: { b: Booking }) {
  const w = useWarna();
  const kanan = b.layanan ? `Poli ${b.layanan.poli.nama}` : (b.penunjang?.unit.nama ?? b.jenis);
  const ket =
    b.status === 'MENUNGGU_BAYAR'
      ? 'Bayar sebelum batas waktu'
      : b.status === 'DIPANGGIL'
        ? `masuk ${tempatLayanan(b)?.split('·').pop()?.trim() ?? 'ruang periksa'}`
        : b.antrean?.hariIni && b.antrean.sedangDipanggil
        ? `Dipanggil ${b.antrean.sedangDipanggil} · Anda ${b.nomorAntrean}`
        : b.estimasiJam && !b.penunjang?.tanpaSlotJam
          ? `Perkiraan giliran ± ${jam(b.estimasiJam)}`
          : (tempatLayanan(b) ?? '');
  return (
    <Potongan onPress={() => router.push(b.status === 'MENUNGGU_BAYAR' ? `/bayar/${b.kodeBooking}` : `/karcis/${b.kodeBooking}`)} label={`${kanan}, ${b.pasien.nama}, ${LABEL_PASIEN[b.status]}`}>
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 8 }}>
        <Teks w={800} s={18} c="judul" num>
          {jamLayanan(b) || b.hari.slice(0, 3)}
        </Teks>
        <Garis style={{ flex: 1, marginBottom: 6 }} />
        <Teks w={800} s={13} c="tinta2" numberOfLines={1} style={{ maxWidth: '55%' }}>
          {kanan}
        </Teks>
      </View>
      <Teks w={800} s={16} style={{ marginTop: 4 }} numberOfLines={2}>
        {b.layanan ? b.layanan.dokter.nama : namaLayanan(b)}
      </Teks>
      <Garis jenis="putus" style={{ marginTop: 8, marginBottom: 7 }} />
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
        <Teks s={13} c="tinta3" num style={{ flex: 1 }} numberOfLines={1}>
          {b.pasien.nama.split(' ')[0]} · {ket}
        </Teks>
        <StatusChip status={b.status} />
      </View>
    </Potongan>
  );
}

// ── Jejak hasil ──

const MIRING = [-8, -12, -9, -11, -7];

function Cap({ ke, status }: { ke: number; status: 'ok' | 'tunggu' | 'belum' }) {
  const w = useWarna();
  if (status === 'ok') {
    return (
      <Svg width={34} height={34} viewBox="0 0 34 34" style={{ transform: [{ rotate: `${MIRING[ke - 1] ?? -9}deg` }] }}>
        <Circle cx={18} cy={16} r={15} fill="none" stroke={w.primer} strokeOpacity={0.38} strokeWidth={1.5} />
        <Circle cx={17} cy={17} r={15.5} fill={w.tipis} stroke={w.primer} strokeWidth={2.6} />
        <Circle cx={17} cy={17} r={11.5} fill="none" stroke={w.primer} strokeWidth={1} />
        <SvgText x={17} y={21.5} fontSize={13} fontFamily={FONT[800]} fill={w.primer} textAnchor="middle">
          {ke}
        </SvgText>
      </Svg>
    );
  }
  return (
    <View
      style={{
        width: 34,
        height: 34,
        borderRadius: 17,
        borderWidth: 2,
        borderStyle: 'dashed',
        borderColor: status === 'tunggu' ? w.primer : w.titik,
        backgroundColor: status === 'tunggu' ? w.tipis : 'transparent',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Teks w={800} s={14} c={status === 'tunggu' ? 'primer' : 'tinta3'}>
        {ke}
      </Teks>
    </View>
  );
}

export function Jejak({ langkah, ringkas }: { langkah: LangkahJejak[]; ringkas?: boolean }) {
  const w = useWarna();
  const hariIni = hariIniServer();
  const iTunggu = langkah.findIndex((l) => !l.waktu);
  return (
    <View accessibilityRole="list">
      {langkah.map((l, i) => {
        const status = l.waktu ? 'ok' : i === iTunggu ? 'tunggu' : 'belum';
        const waktu = l.waktu
          ? l.waktu.slice(0, 10) === hariIni
            ? jamWib(l.waktu)
            : `${new Intl.DateTimeFormat('id-ID', { timeZone: 'Asia/Jakarta', day: 'numeric', month: 'short' }).format(new Date(l.waktu))} ${jamWib(l.waktu)}`
          : status === 'tunggu'
            ? 'menunggu'
            : '';
        return (
          <View key={l.kunci} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 48 }} accessible accessibilityLabel={`${i + 1}. ${l.label}${l.waktu ? `, ${waktu}` : status === 'tunggu' ? ', menunggu' : ', belum'}`}>
            <View style={{ alignItems: 'center' }}>
              <Cap ke={i + 1} status={status} />
              {i < langkah.length - 1 && <Garis jenis="putus" warna={w.titik} tegak panjang={14} style={{ position: 'absolute', top: 38 }} />}
            </View>
            <View style={{ flex: 1 }}>
              <Teks w={700} s={15}>
                {l.label}
              </Teks>
              {!ringkas && l.ket && (
                <Teks w={600} s={13} c="tinta3">
                  {l.ket}
                </Teks>
              )}
            </View>
            <Teks w={l.waktu ? 800 : 700} s={l.waktu ? 14 : 13} c={l.waktu ? 'judul' : 'tinta3'} num>
              {waktu}
            </Teks>
          </View>
        );
      })}
    </View>
  );
}

export function JejakMini({ tahap }: { tahap: number }) {
  const w = useWarna();
  return (
    <View style={{ flexDirection: 'row', gap: 4 }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {[1, 2, 3, 4, 5].map((i) => (
        <View key={i} style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: i <= tahap ? w.primer : 'transparent', borderWidth: i <= tahap ? 0 : 1.5, borderColor: w.titik }} />
      ))}
    </View>
  );
}

/** Cap koral TERDAFTAR pada karcis yang baru tercetak. */
export function CapTerdaftar({ tanggal }: { tanggal: string }) {
  const w = useWarna();
  return (
    <View style={{ position: 'absolute', right: 10, top: 34, transform: [{ rotate: '-12deg' }] }} accessibilityLabel={`Cap terdaftar ${tanggal}`}>
      <Svg width={92} height={92} viewBox="0 0 92 92">
        <Circle cx={46} cy={46} r={43} fill="none" stroke={w.koralTua} strokeWidth={3} />
        <Circle cx={46} cy={46} r={37} fill="none" stroke={w.koralTua} strokeWidth={1.4} />
        <SvgText x={46} y={44} fontSize={11.5} fontFamily={FONT[800]} fill={w.koralTua} textAnchor="middle" letterSpacing={0.6}>
          TERDAFTAR
        </SvgText>
        <SvgText x={46} y={59} fontSize={10.5} fontFamily={FONT[700]} fill={w.koralTua} textAnchor="middle">
          {tanggal}
        </SvgText>
      </Svg>
    </View>
  );
}
