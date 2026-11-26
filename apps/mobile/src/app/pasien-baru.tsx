/** P5 · Data pasien baru (KTP/KK asli dicocokkan di loket saat kunjungan pertama). */
import { LABEL_HUBUNGAN, type Hubungan } from '@firdaus/shared';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Field } from '@/components/field';
import { FieldTanggal, PilihChip, tglKeIso } from '@/components/formulir';
import { Layar } from '@/components/kerangka';
import { Daftar, Pesan, Teks, Tombol } from '@/components/ui';
import { api, GalatApi } from '@/lib/api';
import { useSnackbar } from '@/lib/penyedia';

export default function PasienBaru() {
  const p = useLocalSearchParams<{ hubungan?: Hubungan; awal?: string }>();
  const snackbar = useSnackbar();
  const [hubungan, setHubungan] = useState<Hubungan>(p.hubungan ?? 'DIRI_SENDIRI');
  const [d, setD] = useState({ nama: '', nik: '', tempatLahir: '', tgl: '', jenisKelamin: 'L' as 'L' | 'P', alamat: '', noBpjs: '' });
  const [galat, setGalat] = useState<string | null>(null);
  const [sibuk, setSibuk] = useState(false);
  const iso = tglKeIso(d.tgl);
  const nik = d.nik.replace(/\D/g, '');
  const lengkap = d.nama.trim().length >= 2 && nik.length === 16 && !!iso && d.alamat.trim().length >= 5;

  async function kirim() {
    setGalat(null);
    setSibuk(true);
    try {
      const r = await api<{ nama: string }>('/akun/pasien/baru', {
        body: {
          nama: d.nama.trim(),
          nik,
          tempatLahir: d.tempatLahir.trim() || undefined,
          tglLahir: iso,
          jenisKelamin: d.jenisKelamin,
          alamat: d.alamat.trim(),
          noBpjs: d.noBpjs.replace(/\D/g, '') || undefined,
          hubungan,
        },
      });
      snackbar({ pesan: `${r.nama} tersimpan sebagai pasien baru.` });
      if (p.awal) router.replace('/');
      else router.dismissTo('/akun');
    } catch (e) {
      setGalat(e instanceof GalatApi ? e.message : 'Gagal menyimpan. Coba lagi.');
      setSibuk(false);
    }
  }

  return (
    <Layar
      judul="Pasien baru"
      bawah={
        <Tombol onPress={kirim} sibuk={sibuk} nonaktif={!lengkap}>
          {sibuk ? 'Menyimpan…' : 'Simpan pasien baru'}
        </Tombol>
      }
    >
      <Daftar style={{ padding: 16, gap: 16 }}>
        <PilihChip judul="Pasien ini adalah" pilihan={Object.entries(LABEL_HUBUNGAN) as [Hubungan, string][]} nilai={hubungan} onUbah={setHubungan} />
        <Field label="Nama lengkap sesuai KTP/KK" value={d.nama} onChangeText={(v) => setD({ ...d, nama: v })} autoComplete="name" autoCapitalize="words" />
        <Field label="NIK" value={d.nik} onChangeText={(v) => setD({ ...d, nik: v })} keyboardType="number-pad" maxLength={20} bantu={`16 angka · terisi ${nik.length}`} />
        <Field label="Tempat lahir" value={d.tempatLahir} onChangeText={(v) => setD({ ...d, tempatLahir: v })} autoCapitalize="words" />
        <FieldTanggal label="Tanggal lahir" nilai={d.tgl} onUbah={(v) => setD({ ...d, tgl: v })} />
        <PilihChip
          judul="Jenis kelamin"
          pilihan={[
            ['L', 'Laki-laki'],
            ['P', 'Perempuan'],
          ]}
          nilai={d.jenisKelamin}
          onUbah={(v) => setD({ ...d, jenisKelamin: v })}
        />
        <Field label="Alamat" value={d.alamat} onChangeText={(v) => setD({ ...d, alamat: v })} multiline numberOfLines={3} />
        <Field label="No. BPJS (bila ada)" value={d.noBpjs} onChangeText={(v) => setD({ ...d, noBpjs: v })} keyboardType="number-pad" maxLength={16} bantu="13 angka, boleh dikosongkan" />
      </Daftar>
      <Pesan ikon="kartu">Bawa KTP/KK asli saat kunjungan pertama. Petugas loket mencocokkan data dan membuat nomor rekam medis.</Pesan>
      {galat && <Pesan nada="galat">{galat}</Pesan>}
    </Layar>
  );
}
