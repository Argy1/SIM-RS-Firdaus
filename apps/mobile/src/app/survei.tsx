/** P31 · Survei kepuasan: bintang 1–5 untuk kunjungan terakhir + komentar. */
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { Field } from '@/components/field';
import { Ikon } from '@/components/ikon';
import { Layar } from '@/components/kerangka';
import { namaLayanan } from '@/components/karcis';
import { Chip, Daftar, Galat, Kosong, Memuat, Pesan, Teks, Tombol } from '@/components/ui';
import { api, pesanGalat } from '@/lib/api';
import { useMuat } from '@/lib/muat';
import { useSnackbar } from '@/lib/penyedia';
import { useWarna } from '@/lib/tema';
import type { Booking } from '@/lib/tipe';

const ARTI = ['', 'Sangat kecewa', 'Kurang puas', 'Cukup', 'Puas', 'Sangat puas'];
const TOPIK = ['Waktu tunggu', 'Keramahan petugas', 'Penjelasan dokter', 'Kebersihan', 'Kemudahan aplikasi'];

export default function Survei() {
  const w = useWarna();
  const snackbar = useSnackbar();
  const m = useMuat(() => api<Booking[]>('/booking?status=riwayat'), []);
  const selesai = (m.data ?? []).filter((b) => b.status === 'SELESAI');
  const [kode, setKode] = useState<string | null>(null);
  const [nilai, setNilai] = useState(0);
  const [topik, setTopik] = useState<string[]>([]);
  const [komentar, setKomentar] = useState('');
  const [sibuk, setSibuk] = useState(false);
  const [galat, setGalat] = useState<string | null>(null);
  const b = selesai.find((x) => x.kodeBooking === kode) ?? selesai[0];

  async function kirim() {
    if (!b || !nilai) return;
    setSibuk(true);
    setGalat(null);
    try {
      await api(`/booking/${b.kodeBooking}/survei`, { body: { nilai, komentar: [topik.length ? `Disorot: ${topik.join(', ')}.` : '', komentar.trim()].filter(Boolean).join(' ') || undefined } });
      snackbar({ pesan: 'Terima kasih. Penilaian Anda membantu kami memperbaiki layanan.' });
      router.back();
    } catch (e) {
      setGalat(pesanGalat(e, 'Penilaian gagal dikirim.'));
      setSibuk(false);
    }
  }

  return (
    <Layar
      judul="Beri nilai layanan"
      bawah={
        b ? (
          <Tombol sibuk={sibuk} nonaktif={!nilai} onPress={kirim}>
            Kirim penilaian
          </Tombol>
        ) : undefined
      }
    >
      {m.galat && !m.data ? (
        <Galat pesan={m.galat} ulang={m.segarkan} />
      ) : !m.data ? (
        <Memuat />
      ) : !b ? (
        <Kosong judul="Belum ada kunjungan selesai" ket="Penilaian bisa diberikan setelah kunjungan selesai dilayani." ikon="bintang" />
      ) : (
        <>
          {selesai.length > 1 && (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {selesai.slice(0, 4).map((x) => (
                <Chip key={x.kodeBooking} pilih={x.kodeBooking === b.kodeBooking} onPress={() => setKode(x.kodeBooking)}>
                  {`${namaLayanan(x).replace('Poli ', '')} · ${x.tanggal.slice(8, 10)}/${x.tanggal.slice(5, 7)}`}
                </Chip>
              ))}
            </View>
          )}
          <Daftar style={{ padding: 18, gap: 14, alignItems: 'center' }}>
            <Teks w={800} s={18} c="judul" style={{ textAlign: 'center' }}>
              Bagaimana kunjungan Anda ke {namaLayanan(b)}?
            </Teks>
            <Teks s={14} c="tinta2" style={{ textAlign: 'center' }}>
              {b.tanggalTeks}
              {b.layanan ? ` · ${b.layanan.dokter.nama}` : ''}
            </Teks>
            <View style={{ flexDirection: 'row', gap: 6 }} accessibilityRole="radiogroup" accessibilityLabel="Nilai 1 sampai 5 bintang">
              {[1, 2, 3, 4, 5].map((n) => (
                <Pressable key={n} onPress={() => setNilai(n)} accessibilityRole="radio" accessibilityState={{ checked: nilai === n }} accessibilityLabel={`${n} bintang, ${ARTI[n]}`} style={{ width: 52, height: 52, alignItems: 'center', justifyContent: 'center' }}>
                  <View style={{ opacity: n <= nilai ? 1 : 0.9 }}>
                    <Ikon nama="bintang" ukuran={38} warna={n <= nilai ? w.primer : w.titik} tebal={n <= nilai ? 2.4 : 1.6} />
                  </View>
                </Pressable>
              ))}
            </View>
            <Teks w={800} s={15} c={nilai ? 'judul' : 'tinta3'}>
              {nilai ? ARTI[nilai] : 'Ketuk bintang untuk menilai'}
            </Teks>
          </Daftar>
          {nilai > 0 && (
            <>
              <Teks w={700} s={14} c="tinta2">
                {nilai >= 4 ? 'Apa yang paling baik?' : 'Apa yang perlu diperbaiki?'}
              </Teks>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                {TOPIK.map((t) => (
                  <Chip key={t} pilih={topik.includes(t)} onPress={() => setTopik((x) => (x.includes(t) ? x.filter((y) => y !== t) : [...x, t]))}>
                    {t}
                  </Chip>
                ))}
              </View>
              <Field label="Komentar (opsional)" value={komentar} onChangeText={setKomentar} multiline numberOfLines={3} maxLength={500} />
            </>
          )}
          {galat && <Pesan nada="galat">{galat}</Pesan>}
        </>
      )}
    </Layar>
  );
}
