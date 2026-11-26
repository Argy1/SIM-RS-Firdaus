/** P28 · Notifikasi: kotak masuk push (30 hari), dikelompokkan Hari ini / Sebelumnya. */
import { router } from 'expo-router';
import { useEffect } from 'react';
import { View } from 'react-native';
import { Layar } from '@/components/kerangka';
import { Butir, Daftar, Galat, Kosong, Memuat, SubJudul, Teks } from '@/components/ui';
import { api } from '@/lib/api';
import { jamWib, waktuRelatif } from '@/lib/format';
import { useMuat } from '@/lib/muat';
import { saluranDari } from '@/lib/notif';
import { useNotifBelumDibaca } from '@/lib/penyedia';
import { useWarna } from '@/lib/tema';
import type { Booking, Notifikasi } from '@/lib/tipe';
import { hariIniServer } from '@/lib/waktu';

const IKON = { antrean: 'tiket', jadwal: 'kalender', hasil: 'lab', pengingat: 'lonceng' } as const;

export default function KotakNotifikasi() {
  const w = useWarna();
  const { segarkan } = useNotifBelumDibaca();
  const m = useMuat(() => Promise.all([api<{ belumDibaca: number; item: Notifikasi[] }>('/notifikasi'), api<Booking[]>('/booking?status=aktif'), api<Booking[]>('/booking?status=riwayat')]), []);

  useEffect(() => {
    if (m.data && m.data[0].belumDibaca > 0) api('/notifikasi/baca-semua', { method: 'POST' }).then(segarkan).catch(() => {});
  }, [m.data, segarkan]);

  const [kotak, aktif, riwayat] = m.data ?? [null, [], []];
  const kodeDari = new Map([...(aktif ?? []), ...(riwayat ?? [])].map((b) => [b.id, b]));
  const hariIni = hariIniServer();
  const grup = (kotak?.item ?? []).reduce<Record<string, Notifikasi[]>>((g, n) => {
    const k = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta' }).format(new Date(n.dibuatPada)) === hariIni ? 'Hari ini' : 'Sebelumnya';
    (g[k] ??= []).push(n);
    return g;
  }, {});

  const buka = (n: Notifikasi) => {
    const b = n.bookingId ? kodeDari.get(n.bookingId) : null;
    if (n.templateKode === 'HASIL_TERBIT' && b?.hasilId) router.push(`/hasil/${b.hasilId}`);
    else if (b) router.push(n.templateKode === 'DOKTER_CUTI' ? `/karcis/${b.kodeBooking}?pindah=1` : `/karcis/${b.kodeBooking}`);
  };

  return (
    <Layar judul="Notifikasi" muatUlang={m.muatUlang} memuatUlang={m.memuatUlang}>
      {m.galat && !m.data ? (
        <Galat pesan={m.galat} ulang={m.segarkan} />
      ) : !kotak ? (
        <Memuat />
      ) : kotak.item.length === 0 ? (
        <Kosong judul="Belum ada notifikasi" ket="Pemberitahuan jadwal, giliran, dan hasil Anda akan muncul di sini." ikon="lonceng" />
      ) : (
        Object.entries(grup).map(([judul, isi]) => (
          <View key={judul} style={{ gap: 10 }}>
            <SubJudul>{judul}</SubJudul>
            <Daftar>
              {isi.map((n, i) => (
                <Butir
                  key={n.id}
                  ikon={IKON[saluranDari(n.templateKode)]}
                  judul={
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                      {!n.dibacaPada && <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: w.primer }} accessibilityLabel="Belum dibaca" />}
                      <Teks w={800} s={15} c="judul" style={{ flex: 1 }}>
                        {n.judul}
                      </Teks>
                    </View>
                  }
                  sub={n.isi}
                  kanan={
                    <Teks s={13} c="tinta3" num>
                      {judul === 'Hari ini' ? jamWib(n.dibuatPada) : waktuRelatif(n.dibuatPada)}
                    </Teks>
                  }
                  onPress={n.bookingId ? () => buka(n) : undefined}
                  akhir={i === isi.length - 1}
                />
              ))}
            </Daftar>
          </View>
        ))
      )}
    </Layar>
  );
}
