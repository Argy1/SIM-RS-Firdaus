/** P19 · MCU: daftar paket dan harga (sesuai rsfirdaus.com). */
import { router } from 'expo-router';
import { View } from 'react-native';
import { Layar } from '@/components/kerangka';
import { Baris, Butir, Daftar, Galat, Karcis, Kop, Memuat, Sobek, Teks } from '@/components/ui';
import { api } from '@/lib/api';
import { jam, rupiah } from '@/lib/format';
import { useMuat } from '@/lib/muat';
import type { Katalog } from '@/lib/tipe';

export default function PaketMcu() {
  const m = useMuat(() => api<Katalog>('/penunjang/katalog', { publik: true }), []);
  const k = m.data;
  const unit = k?.unit.find((u) => u.jenis === 'MCU');
  return (
    <Layar judul="Medical check-up" muatUlang={m.muatUlang} memuatUlang={m.memuatUlang}>
      {m.galat && !k ? (
        <Galat pesan={m.galat} ulang={m.segarkan} />
      ) : !k ? (
        <Memuat />
      ) : (
        <>
          <Teks s={15} c="tinta2">
            Paket dan harga sesuai rsfirdaus.com. Bayar di muka lewat QRIS atau virtual account, lalu datang pagi dalam keadaan puasa.
          </Teks>
          <Daftar>
            {k.paketMcu.map((p, i) => (
              <Butir
                key={p.kode}
                ikon="hati"
                judul={p.nama}
                sub={[`${p.item.length} pemeriksaan`, p.item.length > 1 ? p.item.slice(0, 3).join(', ') : ''].filter(Boolean).join(' · ')}
                kanan={
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                    <Teks w={800} s={15} num>
                      {rupiah(p.harga)}
                    </Teks>
                  </View>
                }
                onPress={() => router.push(`/penunjang/mcu/${p.kode}`)}
                akhir={i === k.paketMcu.length - 1}
              />
            ))}
          </Daftar>
          <Karcis>
            <Kop>Unit MCU</Kop>
            <View style={{ marginTop: 8 }}>
              <Baris label="Tempat" nilai={unit?.lokasi ?? '-'} />
              <Baris label="Jam datang" nilai={`${jam(unit?.jamBuka ?? '07:30')}–09.30`} num />
              <Baris label="Hasil" nilai="2 hari kerja" />
            </View>
            <Sobek />
            <Teks s={14} c="tinta2">
              MCU perusahaan didaftarkan HRD lewat admin.
            </Teks>
          </Karcis>
        </>
      )}
    </Layar>
  );
}
