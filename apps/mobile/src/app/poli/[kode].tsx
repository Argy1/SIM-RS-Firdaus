/** P8 · Daftar dokter satu poli dengan jadwal mingguan ringkas. */
import { NAMA_HARI } from '@firdaus/shared';
import { router, useLocalSearchParams } from 'expo-router';
import { Layar } from '@/components/kerangka';
import { Avatar, Butir, Daftar, Galat, Memuat, Status, Teks } from '@/components/ui';
import { View } from 'react-native';
import { api } from '@/lib/api';
import { jam } from '@/lib/format';
import { useMuat } from '@/lib/muat';

type Jadwal = { hari: number; jamMulai: string; jamSelesai: string | null; selesaiTentatif: boolean; jenisKlinik: 'REGULER' | 'EKSEKUTIF' | 'SUNDAY' };
type Data = { poli: { kode: string; nama: string; lokasi: string | null }; dokter: { dokter: { id: string; nama: string; spesialisasi: string }; jadwal: Jadwal[] }[] };

function ringkasJadwal(j: Jadwal[]) {
  const per = new Map<string, number[]>();
  for (const x of j) {
    const k = `${jam(x.jamMulai)}${x.jenisKlinik === 'SUNDAY' ? ' · Sunday Clinic' : x.jenisKlinik === 'EKSEKUTIF' ? ' · Eksekutif' : ''}`;
    per.set(k, [...(per.get(k) ?? []), x.hari]);
  }
  return [...per.entries()].map(([k, h]) => `${h.map((d) => NAMA_HARI[d].slice(0, 3)).join(', ')} ${k}`).join(' · ');
}

export default function DaftarDokter() {
  const { kode } = useLocalSearchParams<{ kode: string }>();
  const m = useMuat(() => api<Data>(`/poli/${kode}/dokter`, { publik: true }), [kode]);
  const d = m.data;
  return (
    <Layar judul={d ? `Poli ${d.poli.nama}` : 'Dokter'} muatUlang={m.muatUlang} memuatUlang={m.memuatUlang}>
      {m.galat && !d ? (
        <Galat pesan={m.galat} ulang={m.segarkan} />
      ) : !d ? (
        <Memuat />
      ) : (
        <>
          <Teks s={15} c="tinta2">
            {d.dokter.length} dokter · {d.poli.lokasi}
          </Teks>
          <Daftar>
            {d.dokter.map(({ dokter, jadwal }, i) => (
              <Butir
                key={dokter.id}
                kiri={<Avatar nama={dokter.nama} />}
                judul={dokter.nama}
                sub={
                  <View style={{ gap: 4 }}>
                    <Teks s={13} c="tinta3" num>
                      {ringkasJadwal(jadwal)}
                    </Teks>
                    {jadwal.some((j) => j.jenisKlinik !== 'REGULER') && <Status nada="navy">{jadwal.some((j) => j.jenisKlinik === 'SUNDAY') ? 'Sunday Clinic' : 'Poli Eksekutif'}</Status>}
                  </View>
                }
                onPress={() => router.push(`/dokter/${dokter.id}`)}
                akhir={i === d.dokter.length - 1}
              />
            ))}
          </Daftar>
        </>
      )}
    </Layar>
  );
}
