/** P16 · Karcis saya: karcis aktif seluruh keluarga dan riwayat kunjungan. */
import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { Layar } from '@/components/kerangka';
import { KarcisRingkas, StatusChip, namaLayanan } from '@/components/karcis';
import { Butir, Chip, Daftar, Galat, Kosong, Memuat, Tombol } from '@/components/ui';
import { api } from '@/lib/api';
import { useMuat } from '@/lib/muat';
import type { Booking } from '@/lib/tipe';

export default function KarcisSaya() {
  const [tab, setTab] = useState<'aktif' | 'riwayat'>('aktif');
  const m = useMuat(() => api<Booking[]>(`/booking?status=${tab}`), [tab], { saatFokus: true });
  const isi = m.data;

  return (
    <Layar judul="Karcis saya" kembali={false} muatUlang={m.muatUlang} memuatUlang={m.memuatUlang}>
      <View style={{ flexDirection: 'row', gap: 8 }} accessibilityRole="tablist">
        <Chip pilih={tab === 'aktif'} onPress={() => setTab('aktif')}>
          {`Aktif${tab === 'aktif' && isi ? ` · ${isi.length}` : ''}`}
        </Chip>
        <Chip pilih={tab === 'riwayat'} onPress={() => setTab('riwayat')}>
          Riwayat
        </Chip>
      </View>
      {m.galat && !isi ? (
        <Galat pesan={m.galat} ulang={m.segarkan} />
      ) : !isi ? (
        <Memuat />
      ) : isi.length === 0 ? (
        <Kosong judul={tab === 'aktif' ? 'Belum ada karcis aktif' : 'Belum ada riwayat kunjungan'} ket={tab === 'aktif' ? 'Karcis seluruh anggota keluarga di akun ini muncul di sini.' : undefined}>
          {tab === 'aktif' && (
            <Tombol penuh={false} onPress={() => router.push('/daftar/pasien')}>
              Daftar berobat
            </Tombol>
          )}
        </Kosong>
      ) : tab === 'aktif' ? (
        isi.map((b) => <KarcisRingkas key={b.id} b={b} />)
      ) : (
        <>
          <Daftar>
            {isi.map((b, i) => (
              <Butir
                key={b.id}
                judul={`${namaLayanan(b)}${b.nomorAntrean ? ` · ${b.nomorAntrean}` : ''}`}
                sub={`${b.tanggalTeks} · ${b.pasien.nama}`}
                kanan={<StatusChip status={b.status} />}
                onPress={() => router.push(`/karcis/${b.kodeBooking}`)}
                akhir={i === isi.length - 1}
              />
            ))}
          </Daftar>
          <Tombol jenis="teks" ikon="riwayat" onPress={() => router.push('/riwayat')}>
            Lihat riwayat kunjungan lengkap
          </Tombol>
        </>
      )}
    </Layar>
  );
}
