/** P25 · Hasil pemeriksaan: lab, radiologi, dan MCU dengan jejak lima titik. */
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { View } from 'react-native';
import { Layar } from '@/components/kerangka';
import { JejakMini } from '@/components/karcis';
import { Butir, Chip, Daftar, Galat, Karcis, Kop, Memuat, Status, Teks, Tombol } from '@/components/ui';
import { api } from '@/lib/api';
import { tanggalPendek } from '@/lib/format';
import { useMuat } from '@/lib/muat';
import type { HasilRingkas } from '@/lib/tipe';

const NADA = { terbit: 'wadah', divalidasi: 'garis', diproses: 'abu', terjadwal: 'abu' } as const;
const UNIT: Record<string, string> = { LAB: 'Lab', RADIOLOGI: 'Radiologi', MCU: 'MCU' };
const IKON = { LAB: 'lab', RADIOLOGI: 'scan', MCU: 'hati' } as const;

export default function Hasil() {
  const m = useMuat(() => api<HasilRingkas[]>('/hasil'), [], { saatFokus: true });
  const [jenis, setJenis] = useState<string | null>(null);
  const [pasien, setPasien] = useState<string | null>(null);
  const data = m.data ?? [];
  const daftarPasien = useMemo(() => [...new Map(data.map((h) => [h.pasien.id, h.pasien.nama])).entries()], [data]);
  const tampil = data.filter((h) => (!jenis || h.jenis === jenis) && (!pasien || h.pasien.id === pasien));

  return (
    <Layar judul="Hasil" kembali={false} muatUlang={m.muatUlang} memuatUlang={m.memuatUlang}>
      {m.galat && !m.data ? (
        <Galat pesan={m.galat} ulang={m.segarkan} />
      ) : !m.data ? (
        <Memuat />
      ) : data.length === 0 ? (
        <Karcis>
          <Kop>Hasil pemeriksaan</Kop>
          <Teks w={800} s={18} c="judul" style={{ marginTop: 10 }}>
            Belum ada hasil
          </Teks>
          <Teks s={15} c="tinta2" style={{ marginTop: 4, marginBottom: 16 }}>
            Hasil lab, radiologi, dan MCU muncul di sini setelah divalidasi dokter.
          </Teks>
          <Tombol onPress={() => router.push('/penunjang/periksa?unit=lab')}>Daftar pemeriksaan lab</Tombol>
        </Karcis>
      ) : (
        <>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            <Chip pilih={!jenis} onPress={() => setJenis(null)}>
              Semua
            </Chip>
            {['LAB', 'RADIOLOGI', 'MCU'].map((j) => (
              <Chip key={j} pilih={jenis === j} onPress={() => setJenis(j)}>
                {UNIT[j]}
              </Chip>
            ))}
          </View>
          {daftarPasien.length > 1 && (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              <Chip pilih={!pasien} onPress={() => setPasien(null)} ikon="keluarga">
                Semua pasien
              </Chip>
              {daftarPasien.map(([id, nama]) => (
                <Chip key={id} pilih={pasien === id} onPress={() => setPasien(id)}>
                  {nama.split(' ')[0]}
                </Chip>
              ))}
            </View>
          )}
          <Daftar>
            {tampil.map((h, i) => (
              <Butir
                key={h.kodeBooking}
                ikon={IKON[h.jenis as keyof typeof IKON] ?? 'dok'}
                judul={h.judul}
                sub={`${h.nomorHasil ?? UNIT[h.jenis] ?? h.jenis} · ${h.pasien.nama.split(' ')[0]} · ${tanggalPendek(h.tanggal)}`}
                kanan={
                  <View style={{ alignItems: 'flex-end', gap: 6 }}>
                    <Status nada={NADA[h.labelTahap]}>{h.labelTahap}</Status>
                    <JejakMini tahap={h.tahap} />
                  </View>
                }
                onPress={() => router.push(h.hasilId && h.labelTahap === 'terbit' ? `/hasil/${h.hasilId}` : `/karcis/${h.kodeBooking}`)}
                akhir={i === tampil.length - 1}
              />
            ))}
            {tampil.length === 0 && (
              <Teks s={15} c="tinta2" style={{ padding: 16 }}>
                Tidak ada hasil untuk saringan ini.
              </Teks>
            )}
          </Daftar>
          <Teks s={13} c="tinta3" style={{ marginHorizontal: 2 }}>
            Lima titik adalah jejak hasil: terdaftar, diperiksa, diunggah, divalidasi dokter, dan terbit. Hasil bisa dibuka setelah divalidasi dokter.
          </Teks>
        </>
      )}
    </Layar>
  );
}
