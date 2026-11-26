/** Penanda "Langkah N dari 5" dan baris ringkasan pilihan di atas tiap langkah daftar. */
import { View } from 'react-native';
import { LANGKAH, type Draf } from '@/lib/draf';
import { useWarna } from '@/lib/tema';
import { Teks } from './ui';

export function PenandaLangkah({ ke, draf, ubah }: { ke: (typeof LANGKAH)[number]; draf?: Draf; ubah?: string }) {
  const w = useWarna();
  const n = LANGKAH.indexOf(ke) + 1;
  return (
    <View style={{ gap: 8, marginBottom: 2 }}>
      <Teks w={700} s={14} c="tinta3">
        {ubah ? `Pindah jadwal karcis ${ubah}` : `Langkah ${n} dari ${LANGKAH.length}`}
      </Teks>
      {!ubah && (
        <View style={{ flexDirection: 'row', gap: 4 }} accessibilityElementsHidden>
          {LANGKAH.map((l, i) => (
            <View key={l} style={{ flex: 1, height: 4, borderRadius: 2, backgroundColor: i < n ? w.primer : w.garis }} />
          ))}
        </View>
      )}
      {draf?.pasien && n > 2 && (
        <Teks s={15} c="tinta2">
          {draf.pasien.nama}
          {draf.poli ? ` · Poli ${draf.poli.nama}` : ''}
        </Teks>
      )}
    </View>
  );
}
