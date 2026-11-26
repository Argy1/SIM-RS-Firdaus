/** P26 · Riwayat kunjungan: garis waktu kunjungan keluarga, dikelompokkan per bulan. */
import { router } from 'expo-router';
import { View } from 'react-native';
import { Layar } from '@/components/kerangka';
import { StatusChip, namaLayanan } from '@/components/karcis';
import { Galat, Garis, Kosong, Memuat, Potongan, SubJudul, Teks } from '@/components/ui';
import { api } from '@/lib/api';
import { useMuat } from '@/lib/muat';
import { useWarna } from '@/lib/tema';
import type { Booking } from '@/lib/tipe';

const bulanDari = (iso: string) => new Intl.DateTimeFormat('id-ID', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(iso.slice(0, 10) + 'T00:00:00Z'));

export default function Riwayat() {
  const w = useWarna();
  const m = useMuat(() => api<Booking[]>('/booking?status=riwayat'), []);
  const grup = (m.data ?? []).reduce<[string, Booking[]][]>((g, b) => {
    const k = bulanDari(b.tanggal);
    const ada = g.find(([x]) => x === k);
    if (ada) ada[1].push(b);
    else g.push([k, [b]]);
    return g;
  }, []);

  return (
    <Layar judul="Riwayat kunjungan" muatUlang={m.muatUlang} memuatUlang={m.memuatUlang}>
      {m.galat && !m.data ? (
        <Galat pesan={m.galat} ulang={m.segarkan} />
      ) : !m.data ? (
        <Memuat />
      ) : m.data.length === 0 ? (
        <Kosong judul="Belum ada riwayat kunjungan" ket="Kunjungan yang selesai atau dibatalkan tercatat di sini." ikon="riwayat" />
      ) : (
        grup.map(([bulan, isi]) => (
          <View key={bulan} style={{ gap: 10 }}>
            <SubJudul>{bulan}</SubJudul>
            {isi.map((b, i) => (
              <View key={b.id} style={{ flexDirection: 'row', gap: 12 }}>
                <View style={{ width: 44, alignItems: 'center' }}>
                  <Teks w={800} s={20} c="judul" num>
                    {Number(b.tanggal.slice(8, 10))}
                  </Teks>
                  <Teks w={700} s={12} c="tinta3">
                    {b.hari.slice(0, 3)}
                  </Teks>
                  {i < isi.length - 1 && <Garis jenis="putus" warna={w.titik} tegak panjang={40} style={{ marginTop: 6 }} />}
                </View>
                <View style={{ flex: 1 }}>
                  <Potongan penuh={b.status !== 'SELESAI'} onPress={() => router.push(b.hasilId ? `/hasil/${b.hasilId}` : `/karcis/${b.kodeBooking}`)} label={`${namaLayanan(b)}, ${b.pasien.nama}`}>
                    <Teks w={800} s={15} c={b.status === 'SELESAI' ? 'judul' : 'tinta3'}>
                      {namaLayanan(b)}
                    </Teks>
                    <Teks s={13} c="tinta2">
                      {b.pasien.nama}
                      {b.layanan ? ` · ${b.layanan.dokter.nama}` : ''}
                    </Teks>
                    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 8 }}>
                      <Teks s={13} c="tinta3" num>
                        {b.nomorAntrean ?? b.kodeBooking}
                        {b.hasil ? ` · hasil ${b.hasil.nomor}` : ''}
                      </Teks>
                      <StatusChip status={b.status} />
                    </View>
                  </Potongan>
                </View>
              </View>
            ))}
          </View>
        ))
      )}
    </Layar>
  );
}
