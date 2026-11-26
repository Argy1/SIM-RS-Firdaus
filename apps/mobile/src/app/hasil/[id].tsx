/** P25 · Struk hasil: nilai + rentang normal (di luar normal diberi kata), kesan, PDF lengkap. */
import { router, useLocalSearchParams } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useState } from 'react';
import { View } from 'react-native';
import { JejakMini } from '@/components/karcis';
import { Layar } from '@/components/kerangka';
import { Baris, Galat, Karcis, Kop, Label, Memuat, Pesan, Sobek, Status, Teks, Tombol } from '@/components/ui';
import { alamatApi, api, pesanGalat } from '@/lib/api';
import { jamWib, tanggalPendek } from '@/lib/format';
import { useMuat } from '@/lib/muat';
import { useWarna } from '@/lib/tema';
import type { HasilDetail } from '@/lib/tipe';

export default function DetailHasil() {
  const w = useWarna();
  const { id } = useLocalSearchParams<{ id: string }>();
  const m = useMuat(() => api<HasilDetail>(`/hasil/${id}`), [id]);
  const [membuka, setMembuka] = useState(false);
  const [galat, setGalat] = useState<string | null>(null);
  const h = m.data;

  async function bukaPdf() {
    setMembuka(true);
    setGalat(null);
    try {
      const t = await api<{ url: string }>(`/hasil/${id}/tautan`);
      await WebBrowser.openBrowserAsync(alamatApi() + t.url, { toolbarColor: w.navy900, controlsColor: '#FFFFFF', showTitle: true });
    } catch (e) {
      setGalat(pesanGalat(e, 'PDF tidak bisa dibuka.'));
    } finally {
      setMembuka(false);
    }
  }

  if (!h) return <Layar judul="Hasil">{m.galat ? <Galat pesan={m.galat} ulang={m.segarkan} /> : <Memuat />}</Layar>;
  const luar = h.nilai.filter((n) => n.tanda);

  return (
    <Layar
      judul={`Hasil ${h.unit?.replace('Radiologi · ', 'radiologi ').toLowerCase() ?? ''}`.trim()}
      bawah={
        <Tombol ikon="dok" sibuk={membuka} onPress={bukaPdf}>
          {membuka ? 'Membuka…' : 'Buka hasil lengkap (PDF)'}
        </Tombol>
      }
    >
      <Karcis style={{ paddingHorizontal: 20 }}>
        <Kop>Struk hasil · {h.nomor}</Kop>
        <Teks w={800} s={21} style={{ marginTop: 8, letterSpacing: -0.2 }}>
          {h.judul}
        </Teks>
        <Teks s={14} c="tinta2" style={{ marginTop: 2 }}>
          {h.pasien.nama} · diperiksa {tanggalPendek(h.tanggalPemeriksaan)}
        </Teks>
        {h.divalidasiOleh && h.divalidasiPada && (
          <Teks s={14} c="tinta2">
            Divalidasi {h.divalidasiOleh} · {tanggalPendek(h.divalidasiPada.slice(0, 10))} {jamWib(h.divalidasiPada)}
          </Teks>
        )}
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 10 }}>
          <JejakMini tahap={5} />
          <Status nada="wadah">Terbit</Status>
        </View>
        {h.nilai.length > 0 && (
          <>
            <Sobek tepi={20} />
            {h.nilai.map((n) => (
              <View key={n.nama} style={{ paddingVertical: 3 }}>
                <Baris
                  label={n.nama}
                  nilai={
                    <Teks w={n.tanda ? 800 : 700} s={15} num c={n.tanda ? 'merah' : 'tinta'}>
                      {n.hasil} {n.satuan}
                    </Teks>
                  }
                />
                <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 8, alignItems: 'center' }}>
                  {n.tanda && <Status nada="merah">{n.tanda === 'TINGGI' ? 'tinggi' : 'rendah'}</Status>}
                  {n.rujukan && (
                    <Teks s={13} c="tinta3" num>
                      normal {n.rujukan}
                    </Teks>
                  )}
                </View>
              </View>
            ))}
          </>
        )}
        {h.kesan && (
          <>
            <Sobek tepi={20} />
            <Label>Kesan</Label>
            <Teks s={16} style={{ marginTop: 4 }}>
              {h.kesan}
            </Teks>
          </>
        )}
        {h.catatanDokter && (
          <>
            <Sobek tepi={20} />
            <Teks s={15} c="tinta2">
              <Teks w={800} s={15}>Catatan dokter:</Teks> {h.catatanDokter}
            </Teks>
          </>
        )}
      </Karcis>
      {luar.length > 0 ? (
        <Pesan>{`${luar.length} nilai di luar rentang normal. Bicarakan hasil ini dengan dokter Anda; angka saja belum tentu berarti sakit.`}</Pesan>
      ) : h.nilai.length > 0 ? (
        <Pesan ikon="centang">Semua nilai dalam rentang normal.</Pesan>
      ) : null}
      {galat && <Pesan nada="galat">{galat}</Pesan>}
      {luar.length > 0 && (
        <Tombol jenis="garis" ikon="stetoskop" onPress={() => router.push('/daftar/pasien')}>
          Daftar kontrol ke poli
        </Tombol>
      )}
      <Tombol jenis="teks" onPress={() => router.push(`/karcis/${h.kodeBooking}`)}>
        Lihat karcis & jejak hasil
      </Tombol>
      <Teks s={13} c="tinta3">
        PDF dibuka lewat tautan khusus yang berlaku 10 menit.
      </Teks>
    </Layar>
  );
}
