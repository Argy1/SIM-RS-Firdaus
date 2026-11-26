/** P7 · Daftar poli + cari (langkah 2). */
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { View } from 'react-native';
import { Field } from '@/components/field';
import { Layar } from '@/components/kerangka';
import { PenandaLangkah } from '@/components/langkah';
import { Butir, Daftar, Galat, Memuat, Teks } from '@/components/ui';
import { api } from '@/lib/api';
import { aturDraf, useDraf } from '@/lib/draf';
import { useMuat } from '@/lib/muat';
import { FONT, useWarna } from '@/lib/tema';
import type { Poli } from '@/lib/tipe';

export default function LangkahPoli() {
  const w = useWarna();
  const d = useDraf();
  const [cari, setCari] = useState('');
  const m = useMuat(() => api<Poli[]>('/poli', { publik: true }), []);
  const hasil = useMemo(() => {
    const q = cari.trim().toLowerCase();
    return (m.data ?? []).filter((p) => !q || p.nama.toLowerCase().includes(q) || p.layanan.some((l) => l.toLowerCase().includes(q)));
  }, [m.data, cari]);

  return (
    <Layar judul="Pilih poli">
      <PenandaLangkah ke="poli" />
      <Field label="Cari poli atau keluhan" value={cari} onChangeText={setCari} bantu="Contoh: anak, mata, gigi, diabetes" returnKeyType="search" />
      {m.galat && !m.data ? (
        <Galat pesan={m.galat} ulang={m.segarkan} />
      ) : !m.data ? (
        <Memuat />
      ) : (
        <Daftar>
          {hasil.map((p, i) => (
            <Butir
              key={p.kode}
              kiri={
                <View style={{ width: 40, height: 40, borderRadius: 12, backgroundColor: d.poli?.kode === p.kode ? w.wadah : w.tipis, alignItems: 'center', justifyContent: 'center' }}>
                  <Teks w={800} s={13} c="primer" style={{ fontFamily: FONT[800] }}>
                    {p.kode}
                  </Teks>
                </View>
              }
              judul={`Poli ${p.nama}`}
              sub={`${p.jumlahDokter} dokter · ${p.layanan.slice(0, 2).join(', ')}`}
              onPress={() => {
                aturDraf({ poli: p, rujukan: undefined, sesi: undefined, dokterId: undefined });
                router.push('/daftar/penjamin');
              }}
              akhir={i === hasil.length - 1}
            />
          ))}
          {hasil.length === 0 && (
            <Teks s={15} c="tinta2" style={{ padding: 16 }}>
              Tidak ada poli yang cocok dengan “{cari}”.
            </Teks>
          )}
        </Daftar>
      )}
    </Layar>
  );
}
