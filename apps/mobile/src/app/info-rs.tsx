/** P29 · Info RS: IGD & SPGDT, customer care, lokasi, ketersediaan kamar rawat inap. */
import { RUMAH_SAKIT } from '@firdaus/shared';
import { Linking, View } from 'react-native';
import { Ikon } from '@/components/ikon';
import { Layar } from '@/components/kerangka';
import { Baris, Butir, Daftar, Galat, Memuat, Pips, SubJudul, Teks } from '@/components/ui';
import { api } from '@/lib/api';
import { useMuat } from '@/lib/muat';
import { useWarna } from '@/lib/tema';

type Kamar = { id: string; nama: string; totalBed: number; terisi: number; tersedia: number; tarif?: number | null };
const angka = (t: string) => t.replace(/\D/g, '').replace(/^0/, '62');

export default function InfoRs() {
  const w = useWarna();
  const m = useMuat(() => api<Kamar[]>('/kamar', { publik: true }), []);
  return (
    <Layar judul="Info RS & IGD" muatUlang={m.muatUlang} memuatUlang={m.memuatUlang}>
      <Daftar>
        <Butir
          kiri={
            <View style={{ width: 40, height: 40, borderRadius: 12, backgroundColor: w.merahTipis, alignItems: 'center', justifyContent: 'center' }}>
              <Ikon nama="telepon" ukuran={20} warna={w.merah} />
            </View>
          }
          judul="IGD 24 jam · SPGDT"
          sub={RUMAH_SAKIT.igdSpgdt}
          onPress={() => Linking.openURL(`tel:${RUMAH_SAKIT.igdSpgdt.replace(/\D/g, '')}`)}
          label="Telepon IGD"
        />
        <Butir ikon="pesan" judul="Customer care (WhatsApp)" sub={RUMAH_SAKIT.customerCare} onPress={() => Linking.openURL(`https://wa.me/${angka(RUMAH_SAKIT.customerCare)}`)} />
        <Butir ikon="telepon" judul="Telepon rumah sakit" sub={RUMAH_SAKIT.telepon} onPress={() => Linking.openURL(`tel:${RUMAH_SAKIT.telepon.replace(/\D/g, '')}`)} />
        <Butir ikon="lokasi" judul="Petunjuk arah" sub={RUMAH_SAKIT.alamat} onPress={() => Linking.openURL(`geo:0,0?q=${encodeURIComponent(`${RUMAH_SAKIT.nama}, ${RUMAH_SAKIT.alamat}`)}`)} akhir />
      </Daftar>

      <SubJudul>Ketersediaan kamar rawat inap</SubJudul>
      {m.galat && !m.data ? (
        <Galat pesan={m.galat} ulang={m.segarkan} />
      ) : !m.data ? (
        <Memuat />
      ) : (
        <Daftar style={{ paddingHorizontal: 16, paddingVertical: 10 }}>
          {m.data.map((k) => (
            <View key={k.id} style={{ paddingVertical: 6 }}>
              <Baris label={k.nama} nilai={k.tersedia === 0 ? 'Penuh' : `${k.tersedia} tersedia`} warnaNilai={k.tersedia === 0 ? 'tinta3' : 'tinta'} num />
              <View style={{ flexDirection: 'row', justifyContent: 'flex-end', alignItems: 'center', gap: 8 }}>
                <Pips sisa={k.tersedia} total={k.totalBed} maks={10} />
                <Teks s={12} c="tinta3" num>
                  dari {k.totalBed} tempat tidur
                </Teks>
              </View>
            </View>
          ))}
          <Teks s={13} c="tinta3" style={{ marginTop: 6 }}>
            Informasi saja; pemesanan kamar dilakukan petugas admisi rawat inap.
          </Teks>
        </Daftar>
      )}
      <Teks s={13} c="tinta3">
        {RUMAH_SAKIT.nama} · {RUMAH_SAKIT.badanUsaha} · {RUMAH_SAKIT.email}
      </Teks>
    </Layar>
  );
}
