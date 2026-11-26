/** Bagian formulir yang dipakai beberapa layar: pilihan chip berlabel dan tanggal lahir. */
import { View } from 'react-native';
import { Field } from './field';
import { Chip, Teks } from './ui';

export function PilihChip<T extends string>({ judul, pilihan, nilai, onUbah }: { judul: string; pilihan: [T, string][]; nilai: T; onUbah: (v: T) => void }) {
  return (
    <View style={{ gap: 8 }} accessibilityRole="radiogroup" accessibilityLabel={judul}>
      <Teks w={700} s={14} c="tinta2">
        {judul}
      </Teks>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {pilihan.map(([k, l]) => (
          <Chip key={k} pilih={nilai === k} onPress={() => onUbah(k)}>
            {l}
          </Chip>
        ))}
      </View>
    </View>
  );
}

/** "31121980" → "31-12-1980" sambil diketik. */
export const formatTglKetik = (t: string) => {
  const a = t.replace(/\D/g, '').slice(0, 8);
  return [a.slice(0, 2), a.slice(2, 4), a.slice(4)].filter(Boolean).join('-');
};

/** "31-12-1980" → "1980-12-31" (null bila belum lengkap / tidak sah). */
export function tglKeIso(t: string): string | null {
  const m = /^(\d{2})-(\d{2})-(\d{4})$/.exec(t);
  if (!m) return null;
  const iso = `${m[3]}-${m[2]}-${m[1]}`;
  const d = new Date(iso + 'T00:00:00Z');
  return Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== iso || d > new Date() ? null : iso;
}

export function FieldTanggal({ label, nilai, onUbah, bantu, galat }: { label: string; nilai: string; onUbah: (v: string) => void; bantu?: string; galat?: string | null }) {
  const salah = nilai.length === 10 && !tglKeIso(nilai);
  return (
    <Field
      label={label}
      value={nilai}
      onChangeText={(t) => onUbah(formatTglKetik(t))}
      keyboardType="number-pad"
      placeholder="HH-BB-TTTT"
      maxLength={10}
      galat={galat ?? (salah ? 'Tanggal tidak sah. Tulis hari-bulan-tahun, mis. 31-12-1980.' : null)}
      bantu={bantu ?? 'Hari-bulan-tahun, mis. 31-12-1980'}
    />
  );
}
