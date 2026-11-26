/** P2 · Masuk dengan nomor HP → kode OTP lewat WhatsApp. */
import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Image, KeyboardAvoidingView, Linking, Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Field } from '@/components/field';
import { Ikon } from '@/components/ikon';
import { DemoBadge, Karcis, Kop, Pesan, Sobek, Teks, Tombol } from '@/components/ui';
import { alamatApi, api, aturServer, GalatApi, simpanSesi } from '@/lib/api';
import { useWarna } from '@/lib/tema';
import { muatSelisih } from '@/lib/waktu';

type JawabMinta = { terkirimKe: string; berlakuDetik: number; kirimUlangDetik: number; kodeDemo?: string };
type JawabVerifikasi = {
  accessToken: string;
  refreshToken: string;
  akun: { id: string; noHp: string; nama: string | null };
  akunBaru: boolean;
  perluPersetujuan: boolean;
  perluHubungkanPasien: boolean;
};

const tampilHp = (no: string) => no.replace(/(\d{4})(\d{4})(\d+)/, '$1 $2 $3');

export default function Masuk() {
  const w = useWarna();
  const inset = useSafeAreaInsets();
  const [noHp, setNoHp] = useState('');
  const [langkah, setLangkah] = useState<'hp' | 'otp'>('hp');
  const [kode, setKode] = useState('');
  const [info, setInfo] = useState<JawabMinta | null>(null);
  const [galat, setGalat] = useState<string | null>(null);
  const [sibuk, setSibuk] = useState(false);
  const [hitung, setHitung] = useState(0);
  const [server, setServer] = useState(alamatApi());
  const [ubahServer, setUbahServer] = useState(false);
  const inputOtp = useRef<any>(null);

  useEffect(() => {
    if (hitung <= 0) return;
    const t = setTimeout(() => setHitung((h) => h - 1), 1000);
    return () => clearTimeout(t);
  }, [hitung]);

  async function minta() {
    setGalat(null);
    setSibuk(true);
    try {
      const r = await api<JawabMinta>('/auth/otp/minta', { body: { noHp }, publik: true });
      setInfo(r);
      setLangkah('otp');
      setKode('');
      setHitung(r.kirimUlangDetik);
      setTimeout(() => inputOtp.current?.focus(), 150);
    } catch (e) {
      setGalat(e instanceof GalatApi ? e.message : 'Gagal mengirim kode.');
      if (e instanceof GalatApi && e.detail?.tungguDetik) {
        setLangkah('otp');
        setHitung(Number(e.detail.tungguDetik));
      }
    } finally {
      setSibuk(false);
    }
  }

  async function verifikasi(k = kode) {
    setGalat(null);
    setSibuk(true);
    try {
      const r = await api<JawabVerifikasi>('/auth/otp/verifikasi', { body: { noHp, kode: k, perangkat: 'Aplikasi Android' }, publik: true });
      await simpanSesi({ accessToken: r.accessToken, refreshToken: r.refreshToken, akunId: r.akun.id, noHp: r.akun.noHp });
      if (r.perluPersetujuan) router.replace({ pathname: '/persetujuan', params: { lanjut: r.perluHubungkanPasien ? 'hubungkan' : '' } });
      else if (r.perluHubungkanPasien) router.replace({ pathname: '/hubungkan', params: { awal: '1' } });
    } catch (e) {
      setGalat(e instanceof GalatApi ? e.message : 'Gagal masuk.');
      setSibuk(false);
    }
  }

  async function simpanServer() {
    await aturServer(server);
    setServer(alamatApi());
    setUbahServer(false);
    muatSelisih(true);
  }

  return (
    <KeyboardAvoidingView behavior="height" style={{ flex: 1, backgroundColor: w.meja }}>
      <ScrollView contentContainerStyle={{ paddingTop: inset.top + 12, paddingHorizontal: 16, paddingBottom: inset.bottom + 24, gap: 18 }} keyboardShouldPersistTaps="handled">
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 56 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <View style={{ width: 36, height: 36, overflow: 'hidden' }}>
              <Image source={require('../../assets/logo-firdaus.png')} style={{ height: 36, width: 102 }} resizeMode="contain" />
            </View>
            <Teks w={800} s={20} c="judul">
              Firdaus Care
            </Teks>
          </View>
          <DemoBadge />
        </View>

        <View style={{ gap: 6, marginTop: 8 }}>
          <Teks w={800} s={30} c="judul" style={{ letterSpacing: -0.6 }} accessibilityRole="header">
            {langkah === 'hp' ? 'Masuk dengan nomor HP' : 'Masukkan kode'}
          </Teks>
          <Teks s={16} c="tinta2">
            {langkah === 'hp' ? 'Nomor yang aktif di WhatsApp. Kami kirim kode masuk 6 angka.' : `Kode dikirim ke WhatsApp ${tampilHp(info?.terkirimKe ?? noHp)}.`}
          </Teks>
        </View>

        <Karcis style={{ paddingHorizontal: 20, paddingBottom: 28 }}>
          <Kop style={{ textAlign: 'center' }}>Masuk Firdaus Care</Kop>
          <View style={{ marginTop: 18, gap: 14 }}>
            {langkah === 'hp' ? (
              <>
                <Field
                  label="Nomor HP"
                  value={noHp}
                  onChangeText={setNoHp}
                  keyboardType="phone-pad"
                  autoComplete="tel"
                  placeholder="08xx xxxx xxxx"
                  bantu="Contoh: 0812 3456 7890"
                  galat={galat}
                  autoFocus
                  onSubmitEditing={minta}
                />
                <Tombol onPress={minta} sibuk={sibuk} nonaktif={noHp.replace(/\D/g, '').length < 10}>
                  {sibuk ? 'Mengirim kode…' : 'Kirim kode lewat WhatsApp'}
                </Tombol>
              </>
            ) : (
              <>
                <Field
                  ref={inputOtp}
                  label="Kode 6 angka"
                  value={kode}
                  onChangeText={(t) => {
                    const k = t.replace(/\D/g, '').slice(0, 6);
                    setKode(k);
                    if (k.length === 6) verifikasi(k);
                  }}
                  keyboardType="number-pad"
                  autoComplete="sms-otp"
                  textContentType="oneTimeCode"
                  maxLength={6}
                  galat={galat}
                  besar
                />
                {info?.kodeDemo && (
                  <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: w.demo, borderRadius: 12, paddingLeft: 14, paddingRight: 4, minHeight: 52 }}>
                    <Teks s={15} style={{ color: w.demoTeks, flex: 1 }}>
                      Mode demo: kode Anda <Teks w={800} s={15} num style={{ color: w.demoTeks }}>{info.kodeDemo}</Teks>
                    </Teks>
                    <Pressable onPress={() => { setKode(info.kodeDemo!); verifikasi(info.kodeDemo!); }} accessibilityRole="button" style={{ minHeight: 44, paddingHorizontal: 12, justifyContent: 'center' }}>
                      <Teks w={800} s={14} style={{ color: w.demoTeks }}>
                        Isi otomatis
                      </Teks>
                    </Pressable>
                  </View>
                )}
                <Tombol onPress={() => verifikasi()} sibuk={sibuk} nonaktif={kode.length !== 6}>
                  {sibuk ? 'Memeriksa…' : 'Masuk'}
                </Tombol>
                <Tombol jenis="teks" onPress={minta} nonaktif={hitung > 0 || sibuk}>
                  {hitung > 0 ? `Kirim ulang dalam ${hitung} detik` : 'Kirim ulang kode'}
                </Tombol>
                <Tombol jenis="teks" onPress={() => { setLangkah('hp'); setGalat(null); }}>
                  Ganti nomor
                </Tombol>
              </>
            )}
          </View>
          <Sobek tepi={20} />
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Ikon nama="gembok" ukuran={18} warna={w.tinta3} />
            <Teks s={13} c="tinta3" style={{ flex: 1 }}>
              Data Anda dilindungi sesuai UU Pelindungan Data Pribadi. Jangan berikan kode kepada siapa pun.
            </Teks>
          </View>
        </Karcis>

        <Pesan ikon="telepon">
          <Teks s={14} c="tinta2">
            Gawat darurat? Langsung ke <Teks w={800} s={14}>IGD 24 jam</Teks> atau telepon{' '}
            <Teks w={800} s={14} c="primer" num onPress={() => Linking.openURL('tel:0881024810345')}>
              0881-0248-10345
            </Teks>
            .
          </Teks>
        </Pesan>

        <View style={{ gap: 8 }}>
          {ubahServer ? (
            <>
              <Field label="Alamat server demo" value={server} onChangeText={setServer} autoCapitalize="none" keyboardType="url" bantu="Mis. http://192.168.1.10:4000/api (IP laptop presentasi)" />
              <Tombol jenis="tonal" onPress={simpanServer}>
                Simpan alamat server
              </Tombol>
            </>
          ) : (
            <Pressable onPress={() => setUbahServer(true)} accessibilityRole="button" style={{ minHeight: 48, justifyContent: 'center', alignItems: 'center' }}>
              <Teks s={13} c="tinta3">
                Server demo: <Teks s={13} w={700} c="tinta2">{server.replace(/^https?:\/\//, '')}</Teks> · ubah
              </Teks>
            </Pressable>
          )}
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
