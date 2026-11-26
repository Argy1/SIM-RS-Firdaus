/** P30 · Profil & pengaturan: nama akun, tema, saluran notifikasi, antrean di layar kunci, server demo. */
import { APP } from '@firdaus/shared';
import * as Notifications from 'expo-notifications';
import { router } from 'expo-router';
import * as SecureStore from 'expo-secure-store';
import { useEffect, useState } from 'react';
import { Linking, View } from 'react-native';
import { Switch } from 'react-native-paper';
import { Field } from '@/components/field';
import { PilihChip } from '@/components/formulir';
import { Layar } from '@/components/kerangka';
import { Baris, Butir, Daftar, Pesan, SubJudul, Teks, Tombol } from '@/components/ui';
import { AntreanLive, antreanLiveTersedia } from '../../modules/antrean-live';
import { alamatApi, api, aturServer, keluar, pesanGalat } from '@/lib/api';
import { mintaIzinNotifikasi, SALURAN } from '@/lib/notif';
import { KUNCI_LAYAR_KUNCI, useSnackbar } from '@/lib/penyedia';
import { useTema, type PilihanTema } from '@/lib/tema';
import type { Akun } from '@/lib/tipe';
import { muatSelisih } from '@/lib/waktu';

export default function Pengaturan() {
  const { pilihan, aturPilihan, w } = useTema();
  const snackbar = useSnackbar();
  const [akun, setAkun] = useState<Akun | null>(null);
  const [nama, setNama] = useState('');
  const [izin, setIzin] = useState<boolean | null>(null);
  const [layarKunci, setLayarKunci] = useState(true);
  const [server, setServer] = useState(alamatApi());
  const [sibuk, setSibuk] = useState(false);

  useEffect(() => {
    api<Akun>('/akun/saya').then((a) => {
      setAkun(a);
      setNama(a.nama ?? '');
    });
    Notifications.getPermissionsAsync().then((s) => setIzin(s.granted));
    SecureStore.getItemAsync(KUNCI_LAYAR_KUNCI).then((v) => setLayarKunci(v !== '0'));
  }, []);

  async function simpanNama() {
    setSibuk(true);
    try {
      const a = await api<Akun>('/akun/saya', { method: 'PATCH', body: { nama: nama.trim() } });
      setAkun(a);
      snackbar({ pesan: 'Nama akun disimpan.' });
    } catch (e) {
      snackbar({ pesan: pesanGalat(e, 'Gagal menyimpan nama.') });
    } finally {
      setSibuk(false);
    }
  }

  return (
    <Layar judul="Profil & pengaturan">
      <SubJudul>Profil</SubJudul>
      <Daftar style={{ padding: 16, gap: 12 }}>
        <Field label="Nama akun" value={nama} onChangeText={setNama} autoCapitalize="words" />
        <Baris label="Nomor HP" nilai={akun?.noHp ?? '-'} num />
        <Tombol jenis="tonal" sibuk={sibuk} nonaktif={!akun || nama.trim().length < 2 || nama.trim() === akun?.nama} onPress={simpanNama}>
          Simpan nama
        </Tombol>
      </Daftar>

      <SubJudul>Tampilan</SubJudul>
      <Daftar style={{ padding: 16 }}>
        <PilihChip<PilihanTema>
          judul="Tema"
          pilihan={[
            ['sistem', 'Ikuti HP'],
            ['terang', 'Terang'],
            ['gelap', 'Gelap'],
          ]}
          nilai={pilihan}
          onUbah={aturPilihan}
        />
      </Daftar>

      <SubJudul>Notifikasi</SubJudul>
      {izin === false && (
        <Pesan nada="peringatan">
          <View style={{ gap: 6 }}>
            <Teks s={14} c="tinta2">
              Notifikasi dimatikan untuk Firdaus Care. Anda tidak akan dikabari saat giliran tiba.
            </Teks>
            <Tombol jenis="teks" penuh={false} onPress={async () => setIzin((await mintaIzinNotifikasi()) || (Linking.openSettings(), false))}>
              Izinkan notifikasi
            </Tombol>
          </View>
        </Pesan>
      )}
      <Daftar>
        <Butir
          ikon="pin"
          judul="Antrean di layar kunci"
          sub={antreanLiveTersedia ? 'Notifikasi menempel setelah check-in' : 'Perlu aplikasi versi APK'}
          kanan={
            <Switch
              value={layarKunci}
              color={w.primer}
              onValueChange={async (v) => {
                setLayarKunci(v);
                await SecureStore.setItemAsync(KUNCI_LAYAR_KUNCI, v ? '1' : '0');
                if (!v) AntreanLive.hentikan();
              }}
            />
          }
        />
        {(Object.keys(SALURAN) as (keyof typeof SALURAN)[]).map((k, i, a) => (
          <Butir key={k} ikon={k === 'antrean' ? 'tiket' : k === 'jadwal' ? 'kalender' : k === 'hasil' ? 'lab' : 'lonceng'} judul={SALURAN[k].nama} sub={SALURAN[k].ket} akhir={i === a.length - 1} />
        ))}
      </Daftar>
      <Tombol jenis="garis" ikon="pengaturan" onPress={() => Linking.openSettings()}>
        Atur saluran di pengaturan Android
      </Tombol>

      <SubJudul>Server demo</SubJudul>
      <Daftar style={{ padding: 16, gap: 10 }}>
        <Field label="Alamat API" value={server} onChangeText={setServer} autoCapitalize="none" keyboardType="url" bantu="Mis. http://192.168.1.10:4000/api (IP laptop presentasi)" />
        <Tombol
          jenis="tonal"
          nonaktif={server.trim() === alamatApi()}
          onPress={async () => {
            await aturServer(server);
            await muatSelisih(true);
            snackbar({ pesan: 'Alamat server disimpan. Masuk ulang bila data tidak muncul.' });
          }}
        >
          Simpan alamat server
        </Tombol>
      </Daftar>

      <Teks s={13} c="tinta3" style={{ textAlign: 'center' }}>
        {APP.nama} {APP.versi} · prototipe mode demo
      </Teks>
      <Tombol
        jenis="teks"
        ikon="keluar"
        onPress={async () => {
          AntreanLive.hentikan();
          await keluar();
          router.replace('/masuk');
        }}
      >
        Keluar dari akun
      </Tombol>
    </Layar>
  );
}
