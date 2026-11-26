/** Daftar poli · langkah 1: untuk siapa. */
import { LABEL_HUBUNGAN } from '@firdaus/shared';
import { router } from 'expo-router';
import { useEffect } from 'react';
import { Layar } from '@/components/kerangka';
import { PenandaLangkah } from '@/components/langkah';
import { Avatar, Butir, Daftar, Galat, Memuat, Pesan, Tombol } from '@/components/ui';
import { api } from '@/lib/api';
import { aturDraf, kosongkanDraf, useDraf } from '@/lib/draf';
import { useMuat } from '@/lib/muat';
import { useWarna } from '@/lib/tema';
import type { Pasien } from '@/lib/tipe';
import { Ikon } from '@/components/ikon';

export default function LangkahPasien() {
  const w = useWarna();
  const d = useDraf();
  const m = useMuat(() => api<Pasien[]>('/akun/pasien'), [], { saatFokus: true });

  useEffect(() => {
    kosongkanDraf();
  }, []);

  return (
    <Layar judul="Untuk siapa?">
      <PenandaLangkah ke="pasien" />
      {m.galat && !m.data ? (
        <Galat pesan={m.galat} ulang={m.segarkan} />
      ) : !m.data ? (
        <Memuat />
      ) : (
        <>
          {m.data.length === 0 && <Pesan>Belum ada data pasien di akun ini. Tambahkan dulu.</Pesan>}
          <Daftar>
            {m.data.map((p, i) => (
              <Butir
                key={p.id}
                kiri={<Avatar nama={p.nama} />}
                judul={p.nama}
                sub={`${p.hubungan ? LABEL_HUBUNGAN[p.hubungan] : ''} · ${p.umur} tahun${p.noBpjs ? ' · punya BPJS' : ''}${p.statusVerifikasi === 'BARU' ? ' · pasien baru' : ''}`}
                kanan={d.pasien?.id === p.id ? <Ikon nama="centang" warna={w.primer} /> : undefined}
                onPress={() => {
                  aturDraf({ pasien: p, penjamin: undefined, rujukan: undefined, sesi: undefined });
                  router.push('/daftar/poli');
                }}
                akhir={i === m.data!.length - 1}
              />
            ))}
          </Daftar>
          <Tombol jenis="tonal" ikon="plus" onPress={() => router.push({ pathname: '/hubungkan', params: { kembali: 'daftar' } })}>
            Tambah anggota keluarga
          </Tombol>
        </>
      )}
    </Layar>
  );
}
