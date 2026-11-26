/** P9 · Profil & jadwal dokter: jadwal mingguan per poli, lalu daftar ke dokter ini. */
import { router, useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';
import { Layar } from '@/components/kerangka';
import { Avatar, Baris, Daftar, Galat, Memuat, Status, SubJudul, Teks, Tombol } from '@/components/ui';
import { api } from '@/lib/api';
import { aturDraf, ambilDraf } from '@/lib/draf';
import { jam } from '@/lib/format';
import { useMuat } from '@/lib/muat';
import type { Poli } from '@/lib/tipe';

type Dokter = {
  id: string;
  nama: string;
  spesialisasi: string;
  jadwal: { id: string; hari: number; namaHari: string; jamMulai: string; jamSelesai: string | null; selesaiTentatif: boolean; jenisKlinik: string; catatan: string | null; poli: { kode: string; nama: string; lokasi: string | null } }[];
};

export default function ProfilDokter() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const m = useMuat(() => api<Dokter>(`/dokter/${id}`, { publik: true }), [id]);
  const d = m.data;
  const perPoli = d ? [...new Map(d.jadwal.map((j) => [j.poli.kode, j.poli])).values()] : [];

  async function daftarKe(kode: string) {
    const poli = (await api<Poli[]>('/poli', { publik: true })).find((p) => p.kode === kode);
    const draf = ambilDraf();
    aturDraf({ poli, dokterId: id, sesi: undefined, rujukan: draf.poli?.kode === kode ? draf.rujukan : undefined });
    if (draf.pasien && draf.penjamin && draf.poli?.kode === kode) router.dismissTo('/daftar/jadwal');
    else router.push('/daftar/pasien');
  }

  return (
    <Layar
      judul="Profil dokter"
      bawah={
        d && perPoli.length === 1 ? (
          <Tombol onPress={() => daftarKe(perPoli[0].kode)}>Pilih jadwal dokter ini</Tombol>
        ) : undefined
      }
    >
      {m.galat && !d ? (
        <Galat pesan={m.galat} ulang={m.segarkan} />
      ) : !d ? (
        <Memuat />
      ) : (
        <>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
            <Avatar nama={d.nama} ukuran={64} />
            <View style={{ flex: 1, gap: 2 }}>
              <Teks w={800} s={20} c="judul">
                {d.nama}
              </Teks>
              <Teks s={15} c="tinta2">
                Spesialis {d.spesialisasi.replace(/^Sp\./, '')}
              </Teks>
            </View>
          </View>
          {perPoli.map((p) => (
            <View key={p.kode} style={{ gap: 8 }}>
              <SubJudul>{`Poli ${p.nama}`}</SubJudul>
              <Daftar style={{ paddingHorizontal: 16, paddingVertical: 10 }}>
                {d.jadwal
                  .filter((j) => j.poli.kode === p.kode)
                  .map((j) => (
                    <Baris key={j.id} label={j.namaHari} nilai={`${jam(j.jamMulai)}–${j.selesaiTentatif || !j.jamSelesai ? 'selesai' : jam(j.jamSelesai)}${j.jenisKlinik === 'SUNDAY' ? ' · Sunday' : j.jenisKlinik === 'EKSEKUTIF' ? ' · Eksekutif' : ''}`} num />
                  ))}
                <Teks s={13} c="tinta3" style={{ marginTop: 6 }}>
                  {p.lokasi}
                </Teks>
              </Daftar>
              {d.jadwal.some((j) => j.poli.kode === p.kode && j.catatan) && <Status nada="navy">{d.jadwal.find((j) => j.poli.kode === p.kode && j.catatan)!.catatan}</Status>}
              {perPoli.length > 1 && (
                <Tombol jenis="tonal" onPress={() => daftarKe(p.kode)}>
                  {`Daftar ke Poli ${p.nama}`}
                </Tombol>
              )}
            </View>
          ))}
          <Teks s={13} c="tinta3">
            Jadwal dari rsfirdaus.com. Jadwal bisa berubah bila dokter cuti; pasien terdampak dikabari lewat notifikasi.
          </Teks>
        </>
      )}
    </Layar>
  );
}
