/** Bagian formulir pendaftaran penunjang: pasien, tanggal, jam, dan langkah bernomor. */
import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { jam } from '@/lib/format';
import { useWarna } from '@/lib/tema';
import type { Pasien, SlotPenunjang } from '@/lib/tipe';
import { Chip, Teks } from './ui';

export function PilihPasien({ pasien, nilai, onPilih }: { pasien: Pasien[]; nilai: string | null; onPilih: (p: Pasien) => void }) {
  if (!pasien.length) {
    return (
      <Teks s={15} c="tinta2">
        Belum ada data pasien di akun ini.{' '}
        <Teks w={800} s={15} c="primer" onPress={() => router.push({ pathname: '/hubungkan', params: { kembali: 'penunjang' } })}>
          Tambahkan data pasien
        </Teks>
      </Teks>
    );
  }
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }} accessibilityRole="radiogroup" accessibilityLabel="Pasien">
      {pasien.map((p) => (
        <Chip key={p.id} pilih={p.id === nilai} onPress={() => onPilih(p)}>
          {p.nama.split(' ').slice(0, 2).join(' ')}
        </Chip>
      ))}
    </View>
  );
}

export function PilihTanggal({ slot, nilai, onPilih, maks = 12 }: { slot: SlotPenunjang[]; nilai: string | null; onPilih: (t: string) => void; maks?: number }) {
  const w = useWarna();
  const per = new Map<string, { hari: string; bisa: boolean }>();
  for (const s of slot) {
    const ada = per.get(s.tanggal);
    per.set(s.tanggal, { hari: s.hari, bisa: (ada?.bisa ?? false) || s.bisaDipesan });
  }
  const daftar = [...per.entries()].slice(0, maks);
  if (!daftar.length) return <Teks s={15} c="tinta3">Belum ada jadwal dalam dua minggu ke depan.</Teks>;
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -16 }} contentContainerStyle={{ gap: 8, paddingHorizontal: 16, paddingVertical: 2 }} accessibilityRole="radiogroup" accessibilityLabel="Tanggal">
      {daftar.map(([t, v]) => {
        const pilih = t === nilai;
        return (
          <Pressable
            key={t}
            onPress={v.bisa ? () => onPilih(t) : undefined}
            accessibilityRole="radio"
            accessibilityState={{ checked: pilih, disabled: !v.bisa }}
            accessibilityLabel={`${v.hari} ${Number(t.slice(8))}${v.bisa ? '' : ', penuh'}`}
            style={{ width: 58, height: 68, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: pilih ? w.primer : v.bisa ? w.kertas : w.batal, borderWidth: pilih || !v.bisa ? 0 : 1, borderColor: w.outlineChip }}
          >
            <Teks w={700} s={12} style={{ color: pilih ? w.onPrimer : w.tinta3 }}>
              {v.hari.slice(0, 3)}
            </Teks>
            <Teks w={800} s={20} num style={{ color: pilih ? w.onPrimer : v.bisa ? w.tinta : w.tinta3, textDecorationLine: v.bisa ? 'none' : 'line-through' }}>
              {Number(t.slice(8))}
            </Teks>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

/** Jam per slot: yang terisi dicoret, tidak disembunyikan. */
export function GridJam({ slot, nilai, onPilih }: { slot: SlotPenunjang[]; nilai: string | null; onPilih: (s: SlotPenunjang) => void }) {
  const w = useWarna();
  const grup = (judul: string, isi: SlotPenunjang[]) =>
    isi.length > 0 && (
      <View key={judul} style={{ gap: 8 }}>
        <Teks w={800} s={12} c="tinta3" style={{ letterSpacing: 1.6 }}>
          {judul.toUpperCase()}
        </Teks>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }} accessibilityRole="radiogroup" accessibilityLabel={judul}>
          {isi.map((s) => {
            const pilih = s.id === nilai;
            return (
              <Pressable
                key={s.id}
                onPress={s.bisaDipesan ? () => onPilih(s) : undefined}
                accessibilityRole="radio"
                accessibilityState={{ checked: pilih, disabled: !s.bisaDipesan }}
                accessibilityLabel={`${jam(s.jamMulai)}${s.bisaDipesan ? '' : `, ${s.alasan?.toLowerCase() ?? 'tidak tersedia'}`}`}
                style={{ width: 72, height: 44, borderRadius: 8, alignItems: 'center', justifyContent: 'center', backgroundColor: pilih ? w.primer : s.bisaDipesan ? w.kertas : w.batal, borderWidth: pilih || !s.bisaDipesan ? 0 : 1, borderColor: '#C3CAD6' }}
              >
                <Teks w={700} s={15} num style={{ color: pilih ? w.onPrimer : s.bisaDipesan ? w.tinta : w.tinta3, textDecorationLine: s.bisaDipesan ? 'none' : 'line-through' }}>
                  {jam(s.jamMulai)}
                </Teks>
              </Pressable>
            );
          })}
        </View>
      </View>
    );
  return (
    <View style={{ gap: 14 }}>
      {grup('Pagi', slot.filter((s) => s.jamMulai < '12:00'))}
      {grup('Siang & sore', slot.filter((s) => s.jamMulai >= '12:00'))}
      {!slot.length && <Teks s={15} c="tinta3">Tidak ada jam praktik di tanggal ini.</Teks>}
    </View>
  );
}

export function Bagian({ nomor, judul, ket, children }: { nomor: number; judul: string; ket?: string; children: ReactNode }) {
  return (
    <View style={{ gap: 10, marginTop: 10 }}>
      <View>
        <Teks w={800} s={18} c="judul" accessibilityRole="header">
          <Teks w={800} s={14} c="tinta3" num>
            {nomor}{'  '}
          </Teks>
          {judul}
        </Teks>
        {ket && (
          <Teks s={14} c="tinta3">
            {ket}
          </Teks>
        )}
      </View>
      {children}
    </View>
  );
}
