/** P27 · Akun: keluarga di akun ini, lalu info RS, pengaturan, riwayat, survei, keluar. */
import { LABEL_HUBUNGAN } from '@firdaus/shared';
import { router } from 'expo-router';
import { View } from 'react-native';
import { Layar } from '@/components/kerangka';
import { Avatar, Baris, Butir, Daftar, Galat, Memuat, Status, SubJudul, Teks, Tombol } from '@/components/ui';
import { api, keluar } from '@/lib/api';
import { useMuat } from '@/lib/muat';
import type { Akun, Pasien } from '@/lib/tipe';

const STATUS_PASIEN = {
  TERVERIFIKASI: { teks: 'Terverifikasi', nada: 'garis' },
  BARU: { teks: 'Verifikasi di loket', nada: 'navy' },
  GANDA: { teks: 'Dicek petugas', nada: 'navy' },
} as const;

export default function HalamanAkun() {
  const m = useMuat(() => Promise.all([api<Akun>('/akun/saya'), api<Pasien[]>('/akun/pasien')]), [], { saatFokus: true });
  const [akun, pasien] = m.data ?? [null, null];

  return (
    <Layar judul="Akun" kembali={false} muatUlang={m.muatUlang} memuatUlang={m.memuatUlang}>
      {m.galat && !m.data ? (
        <Galat pesan={m.galat} ulang={m.segarkan} />
      ) : !akun || !pasien ? (
        <Memuat />
      ) : (
        <>
          <Daftar style={{ paddingHorizontal: 16, paddingVertical: 12 }}>
            <Baris label="Nama akun" nilai={akun.nama ?? '-'} />
            <Baris label="Nomor HP" nilai={akun.noHp} num />
            <Baris label="Kebijakan privasi" nilai={akun.versiPrivasiDisetujui ? `Disetujui ${akun.versiPrivasiDisetujui}` : 'Belum'} />
          </Daftar>

          <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between' }}>
            <SubJudul>Keluarga di akun ini</SubJudul>
            <Teks s={13} c="tinta3">
              {pasien.length} dari 10
            </Teks>
          </View>
          <Daftar>
            {pasien.map((p, i) => {
              const s = STATUS_PASIEN[p.statusVerifikasi];
              return (
                <Butir
                  key={p.id}
                  kiri={<Avatar nama={p.nama} />}
                  judul={p.nama}
                  sub={`${p.hubungan ? LABEL_HUBUNGAN[p.hubungan] : ''} · ${p.umur} th${p.noRm ? ` · RM ${p.noRm}` : ''}${p.noBpjs ? ' · BPJS' : ''}`}
                  kanan={<Status nada={s.nada}>{s.teks}</Status>}
                  akhir={i === pasien.length - 1}
                />
              );
            })}
            {pasien.length === 0 && (
              <Teks s={15} c="tinta2" style={{ padding: 16 }}>
                Belum ada pasien. Tambahkan diri Anda atau keluarga.
              </Teks>
            )}
          </Daftar>
          <Tombol jenis="tonal" ikon="plus" onPress={() => router.push({ pathname: '/hubungkan', params: { kembali: 'akun' } })}>
            Tambah anggota keluarga
          </Tombol>

          <SubJudul>Lainnya</SubJudul>
          <Daftar>
            <Butir ikon="riwayat" judul="Riwayat kunjungan" sub="Semua kunjungan keluarga" onPress={() => router.push('/riwayat')} />
            <Butir ikon="info" judul="Info RS & IGD" sub="Telepon, lokasi, ketersediaan kamar" onPress={() => router.push('/info-rs')} />
            <Butir ikon="bintang" judul="Beri nilai layanan" sub="Survei kepuasan singkat" onPress={() => router.push('/survei')} />
            <Butir ikon="pengaturan" judul="Profil & pengaturan" sub="Nama, tema, notifikasi, server demo" onPress={() => router.push('/pengaturan')} akhir />
          </Daftar>

          <Tombol
            jenis="teks"
            ikon="keluar"
            onPress={async () => {
              await keluar();
              router.replace('/masuk');
            }}
          >
            Keluar dari akun
          </Tombol>
        </>
      )}
    </Layar>
  );
}
