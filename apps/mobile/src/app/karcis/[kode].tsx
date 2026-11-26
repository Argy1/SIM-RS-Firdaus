/**
 * P15/P17 · Karcis: nomor, QR untuk kiosk, antrean live (realtime + 15 detik),
 * jejak hasil untuk penunjang, pindah jadwal, batal, dan konfirmasi hadir HD.
 * ?baru=1 menampilkan karcis keluar dari celah cetak dengan cap TERDAFTAR.
 */
import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { View } from 'react-native';
import { Button, Dialog, Portal, RadioButton } from 'react-native-paper';
import { CapMendarat, CelahCetak } from '@/components/cetak';
import { Layar } from '@/components/kerangka';
import { CapTerdaftar, Jejak, KodeQr, StatusChip } from '@/components/karcis';
import { Baris, Daftar, Galat, Karcis, Kop, Label, Memuat, Penanda, Pesan, Sobek, Teks, Tombol } from '@/components/ui';
import { api, pesanGalat } from '@/lib/api';
import { jam, jamWib, rupiah } from '@/lib/format';
import { useSnackbar } from '@/lib/penyedia';
import { persiapanDari, STATUS_AKTIF } from '@/lib/penunjang';
import { useKarcisLive } from '@/lib/realtime';
import { FONT, useWarna } from '@/lib/tema';
import type { Booking } from '@/lib/tipe';
import { hariIniServer } from '@/lib/waktu';

const ALASAN_BATAL = ['Sudah sembuh / tidak jadi berobat', 'Ada keperluan mendadak', 'Ingin pindah ke dokter lain', 'Salah memilih jadwal'];

function DialogBatal({ b, tutup, selesai }: { b: Booking; tutup: () => void; selesai: (b: Booking) => void }) {
  const w = useWarna();
  const [alasan, setAlasan] = useState(ALASAN_BATAL[0]);
  const [sibuk, setSibuk] = useState(false);
  const [galat, setGalat] = useState<string | null>(null);
  async function batal() {
    setSibuk(true);
    setGalat(null);
    try {
      selesai(await api<Booking>(`/booking/${b.kodeBooking}/batal`, { body: { alasan } }));
    } catch (e) {
      setGalat(pesanGalat(e, 'Gagal membatalkan.'));
      setSibuk(false);
    }
  }
  return (
    <Portal>
      <Dialog visible onDismiss={tutup} style={{ backgroundColor: w.kertas, borderRadius: 28 }}>
        <Dialog.Title style={{ fontFamily: FONT[800], color: w.judul }}>Batalkan karcis ini?</Dialog.Title>
        <Dialog.Content style={{ gap: 10 }}>
          <Teks s={15} c="tinta2">
            Kuota {b.nomorAntrean ?? b.kodeBooking} dikembalikan untuk pasien lain. Pembatalan tidak bisa diurungkan.
          </Teks>
          <RadioButton.Group onValueChange={setAlasan} value={alasan}>
            {ALASAN_BATAL.map((a) => (
              <RadioButton.Item key={a} label={a} value={a} color={w.primer} uncheckedColor={w.outline} labelStyle={{ fontFamily: FONT[500], fontSize: 15, color: w.tinta }} style={{ paddingHorizontal: 0, minHeight: 48 }} position="leading" />
            ))}
          </RadioButton.Group>
          {galat && <Pesan nada="galat">{galat}</Pesan>}
        </Dialog.Content>
        <Dialog.Actions>
          <Button onPress={tutup} disabled={sibuk} textColor={w.primer} labelStyle={{ fontFamily: FONT[700] }}>
            Tidak jadi
          </Button>
          <Button onPress={batal} loading={sibuk} mode="contained" buttonColor={w.primer} textColor={w.onPrimer} labelStyle={{ fontFamily: FONT[700] }}>
            Ya, batalkan
          </Button>
        </Dialog.Actions>
      </Dialog>
    </Portal>
  );
}

function IsiPoli({ b, aktif, dicoret }: { b: Booking; aktif: boolean; dicoret: boolean }) {
  const a = b.antrean;
  return (
    <>
      <Kop style={{ textAlign: 'center' }}>Firdaus Hospital</Kop>
      <Teks s={14} c="tinta3" style={{ textAlign: 'center', marginTop: 2 }}>
        {b.tanggalTeks}
      </Teks>
      {b.status !== 'DIPANGGIL' && (
        <View style={{ alignItems: 'center', marginTop: 12 }}>
          <StatusChip status={b.status} tengah />
        </View>
      )}
      <Label style={{ textAlign: 'center', marginTop: 14 }}>Nomor antrean</Label>
      <Teks w={800} s={56} num c={dicoret ? 'tinta3' : 'tinta'} style={{ textAlign: 'center', letterSpacing: -1, marginTop: 4, textDecorationLine: dicoret ? 'line-through' : 'none' }}>
        {b.nomorAntrean ?? '—'}
      </Teks>
      <Teks w={700} s={16} style={{ textAlign: 'center', marginTop: 4 }}>
        Poli {b.layanan?.poli.nama}
      </Teks>
      <Teks s={15} c="tinta2" style={{ textAlign: 'center' }}>
        {b.layanan?.dokter.nama}
      </Teks>
      {a?.hariIni && a.sedangDipanggil && b.status !== 'DIPANGGIL' && b.status !== 'DILAYANI' && aktif && (
        <View style={{ alignItems: 'center', marginTop: 12 }}>
          <Penanda tengah>
            Dipanggil {a.sedangDipanggil} · {a.antreanDiDepan === 0 ? 'Anda berikutnya' : `${a.antreanDiDepan} lagi`}
          </Penanda>
        </View>
      )}
      {b.status === 'DIPANGGIL' && (
        <View style={{ alignItems: 'center', marginTop: 12 }}>
          <Penanda tengah>Giliran Anda · masuk {b.layanan?.poli.lokasi?.split('·').pop()?.trim()}</Penanda>
        </View>
      )}
      <Sobek />
      {aktif && b.status !== 'DIPANGGIL' && b.status !== 'DILAYANI' && (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14, marginBottom: 12 }}>
          <KodeQr isi={b.kodeBooking} ukuran={100} />
          <View style={{ flex: 1 }}>
            <Label>Kode booking</Label>
            <Teks w={800} s={22} num style={{ marginTop: 2, letterSpacing: 1 }}>
              {b.kodeBooking}
            </Teks>
            <Teks s={14} c="tinta2">
              {b.status === 'CHECK_IN' ? 'Sudah check-in. Tunggu panggilan di depan ruang.' : 'Scan di kiosk lobi untuk check-in'}
            </Teks>
          </View>
        </View>
      )}
      <Baris label="Pasien" nilai={b.pasien.nama} />
      <Baris label="Ruang" nilai={b.layanan?.poli.lokasi ?? '-'} />
      <Baris label="Jam praktik" nilai={b.layanan ? b.layanan.jamPraktik.split('–').map(jam).join('–') : '-'} num />
      <Baris label="Perkiraan" nilai={`± ${b.estimasiJam ? jam(b.estimasiJam) : '-'}`} num />
      <Baris label="Penjamin" nilai={b.noSep ? `${b.penjamin.nama} · SEP terbit` : b.penjamin.nama} />
      {!aktif && <Baris label="Kode booking" nilai={b.kodeBooking} num />}
    </>
  );
}

function IsiPenunjang({ b, aktif, dicoret }: { b: Booking; aktif: boolean; dicoret: boolean }) {
  const p = b.penunjang!;
  return (
    <>
      <Kop style={{ textAlign: 'center' }}>Firdaus Hospital · {p.unit.nama.replace(/^Radiologi · /, 'Radiologi ')}</Kop>
      <Teks s={14} c="tinta3" style={{ textAlign: 'center', marginTop: 2 }}>
        {b.tanggalTeks}
      </Teks>
      <View style={{ alignItems: 'center', marginTop: 12 }}>
        <StatusChip status={b.status} tengah />
      </View>
      <Label style={{ textAlign: 'center', marginTop: 14 }}>Nomor antrean</Label>
      <Teks w={800} s={52} num c={dicoret ? 'tinta3' : 'tinta'} style={{ textAlign: 'center', letterSpacing: -1, marginTop: 4, textDecorationLine: dicoret ? 'line-through' : 'none' }}>
        {b.nomorAntrean ?? '—'}
      </Teks>
      <Teks w={700} s={17} style={{ textAlign: 'center', marginTop: 4 }}>
        {b.hasil?.judul ?? p.nama}
      </Teks>
      <Teks s={15} c="tinta2" style={{ textAlign: 'center' }}>
        {p.unit.lokasi}
      </Teks>
      <Sobek />
      {aktif && b.status !== 'MENUNGGU_BAYAR' && (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14, marginBottom: 12 }}>
          <KodeQr isi={b.kodeBooking} ukuran={92} />
          <View style={{ flex: 1 }}>
            <Label>Kode booking</Label>
            <Teks w={800} s={22} num style={{ marginTop: 2, letterSpacing: 1 }}>
              {b.kodeBooking}
            </Teks>
            <Teks s={14} c="tinta2">
              Tunjukkan ke petugas {p.unit.nama.replace(/^Radiologi · /, 'radiologi ').toLowerCase()}
            </Teks>
          </View>
        </View>
      )}
      <Baris label="Pasien" nilai={b.pasien.nama} />
      <Baris label={p.tanpaSlotJam ? 'Datang' : 'Jam'} nilai={p.tanpaSlotJam ? p.jamBuka.split('–').map(jam).join('–') : jam(p.jam ?? '')} num />
      {p.terapi && <Baris label="Sesi" nilai={`${p.terapi.sesiKe} dari ${p.terapi.jumlahSesi}`} num />}
      {b.totalBiaya ? <Baris label={b.pembayaran?.status === 'BERHASIL' ? 'Lunas' : 'Biaya'} nilai={rupiah(b.totalBiaya)} num /> : null}
      <Baris label="Penjamin" nilai={b.penjamin.nama} />
      {b.jejak && !['DIBATALKAN', 'KEDALUWARSA', 'MENUNGGU_BAYAR'].includes(b.status) && (
        <>
          <Sobek />
          <Label style={{ marginBottom: 4 }}>Jejak hasil</Label>
          <Jejak langkah={b.jejak} />
        </>
      )}
    </>
  );
}

export default function DetailKarcis() {
  const w = useWarna();
  const { kode, baru: paramBaru, arah, pindah } = useLocalSearchParams<{ kode: string; baru?: string; arah?: string; pindah?: string }>();
  const snackbar = useSnackbar();
  const [b, setB] = useState<Booking | null>(null);
  const [galat, setGalat] = useState<string | null>(null);
  const [dialog, setDialog] = useState(false);
  const [capTurun, setCapTurun] = useState(paramBaru !== '1');
  const [sibukHd, setSibukHd] = useState(false);

  const muat = useCallback(() => {
    api<Booking>(`/booking/${kode}`)
      .then((x) => {
        setB(x);
        setGalat(null);
      })
      .catch((e) => setGalat(pesanGalat(e)));
  }, [kode]);

  useEffect(muat, [muat]);
  useKarcisLive(kode, muat);

  const pantau = b?.antrean?.hariIni && ['TERJADWAL', 'CHECK_IN', 'DIPANGGIL', 'DILAYANI'].includes(b.status);
  useEffect(() => {
    if (!pantau) return;
    const t = setInterval(muat, 15000);
    return () => clearInterval(t);
  }, [pantau, muat]);

  if (!b) {
    return (
      <Layar judul="Karcis">
        {galat ? <Galat pesan={galat} ulang={muat} /> : <Memuat />}
      </Layar>
    );
  }

  const aktif = STATUS_AKTIF.includes(b.status);
  const baru = paramBaru === '1' && aktif;
  const dicoret = !aktif && b.status !== 'SELESAI';
  const a = b.antrean;
  const hariIni = b.tanggal.slice(0, 10) === hariIniServer();
  const persiapan = persiapanDari(b);
  const lokasi = b.layanan?.poli.lokasi ?? b.penunjang?.unit.lokasi ?? '';
  const tgl = `${b.tanggal.slice(8, 10)}·${b.tanggal.slice(5, 7)}·${b.tanggal.slice(0, 4)}`;

  return (
    <>
      <Layar
        judul={baru ? 'Pendaftaran berhasil' : b.penunjang ? 'Karcis pemeriksaan' : 'Karcis poli'}
        muatUlang={muat}
        bawah={
          baru ? (
            <Tombol onPress={() => router.dismissTo('/')}>Kembali ke beranda</Tombol>
          ) : b.status === 'MENUNGGU_BAYAR' ? (
            <Tombol ikon="kartu" onPress={() => router.push(`/bayar/${b.kodeBooking}`)}>
              Bayar sekarang
            </Tombol>
          ) : b.hasilId ? (
            <Tombol ikon="dok" onPress={() => router.push(`/hasil/${b.hasilId}`)}>
              Lihat hasil {b.hasil?.nomor}
            </Tombol>
          ) : (b.status === 'DIPANGGIL' || b.status === 'CHECK_IN') && lokasi ? (
            <Tombol ikon="arah" onPress={() => router.setParams({ arah: '1' })}>
              Arah ke {lokasi.split('·').pop()?.trim()}
            </Tombol>
          ) : undefined
        }
      >
        {baru && (
          <View style={{ gap: 4, marginBottom: 4 }}>
            <Teks w={800} s={26} c="judul" style={{ letterSpacing: -0.4 }} accessibilityRole="header">
              Karcis Anda sudah dicetak
            </Teks>
            <Teks s={15} c="tinta2">
              {b.penunjang
                ? b.status === 'MENUNGGU_BAYAR'
                  ? 'Selesaikan pembayaran agar jadwal Anda terkunci.'
                  : `Simpan karcis ini dan datang langsung ke ${b.penunjang.unit.lokasi}.`
                : `Datang dan check-in di kiosk mulai pukul ${b.checkInMulai ? jamWib(b.checkInMulai) : '-'}. Pengingat dikirim H-1 pukul 19.00.`}
            </Teks>
          </View>
        )}

        {arah === '1' && lokasi ? (
          <Pesan ikon="arah">
            <Teks s={14} c="tinta2">
              <Teks w={800} s={14}>{lokasi}.</Teks> Dari lobi utama ikuti papan petunjuk {b.penunjang ? b.penunjang.unit.nama : 'Poliklinik'}. Tanya petugas berompi navy bila ragu.
            </Teks>
          </Pesan>
        ) : null}
        {pindah === '1' && b.bisaUbah && (
          <Pesan ikon="kalender">
            <View style={{ gap: 6 }}>
              <Teks s={14} c="tinta2">
                Jadwal dokter berubah. Pilih jadwal baru tanpa mengulang pendaftaran.
              </Teks>
              <Tombol jenis="tonal" penuh={false} onPress={() => router.push({ pathname: '/daftar/jadwal', params: { ubah: b.kodeBooking } })}>
                Pilih jadwal baru
              </Tombol>
            </View>
          </Pesan>
        )}

        <CelahCetak cetak={baru} onSelesai={() => setCapTurun(true)}>
          <Karcis tanpaAtas={baru} style={{ paddingHorizontal: 20, paddingBottom: 30 }}>
            {b.penunjang ? <IsiPenunjang b={b} aktif={aktif} dicoret={dicoret} /> : <IsiPoli b={b} aktif={aktif} dicoret={dicoret} />}
            {baru && (
              <CapMendarat tampil={capTurun}>
                <CapTerdaftar tanggal={tgl} />
              </CapMendarat>
            )}
          </Karcis>
        </CelahCetak>

        {a?.hariIni && aktif && !b.penunjang && !['DIPANGGIL', 'DILAYANI'].includes(b.status) && (
          <Daftar style={{ paddingHorizontal: 16, paddingVertical: 12 }}>
            <Baris label="Di depan Anda" nilai={`${a.antreanDiDepan} pasien`} num />
            <Baris label="Perkiraan menunggu" nilai={`± ${a.perkiraanMenit} menit`} num />
            <Teks s={13} c="tinta3" style={{ marginTop: 6 }}>
              {b.status === 'CHECK_IN' ? 'Antrean juga tampil di layar kunci HP Anda.' : 'Diperbarui otomatis.'}
            </Teks>
          </Daftar>
        )}

        {b.penunjang && !b.hasilId && b.hasil?.status === 'DRAF' && (
          <Pesan>Hasil sudah diunggah dan sedang diperiksa dokter. Anda dikabari begitu hasil terbit.</Pesan>
        )}
        {persiapan && ['TERJADWAL', 'CHECK_IN'].includes(b.status) && (
          <Daftar style={{ padding: 16, gap: 4 }}>
            <Teks w={800} s={16} c="judul">
              Persiapan
            </Teks>
            <Teks s={15} c="tinta2">
              {persiapan}
            </Teks>
          </Daftar>
        )}
        {b.jenis === 'HD' && b.status === 'TERJADWAL' && (
          b.penunjang?.dikonfirmasiPada ? (
            <Pesan ikon="centang">Anda sudah mengonfirmasi hadir. Datang 30 menit sebelum shift.</Pesan>
          ) : (
            <Tombol
              sibuk={sibukHd}
              onPress={async () => {
                setSibukHd(true);
                await api(`/booking/${b.kodeBooking}/konfirmasi-hadir`, { body: {} }).catch(() => {});
                muat();
                setSibukHd(false);
              }}
            >
              Saya hadir {b.hari}
            </Tombol>
          )
        )}

        {b.status === 'DIBATALKAN' && b.alasanBatal && <Pesan>Dibatalkan: {b.alasanBatal}</Pesan>}
        {aktif && !baru && (b.bisaUbah || b.bisaBatal) && (
          <View style={{ gap: 8 }}>
            {b.bisaUbah && !b.penunjang && (
              <Tombol jenis="tonal" ikon="kalender" onPress={() => router.push({ pathname: '/daftar/jadwal', params: { ubah: b.kodeBooking } })}>
                Pindah jadwal
              </Tombol>
            )}
            {b.bisaBatal && (
              <Tombol jenis="teks" onPress={() => setDialog(true)}>
                Batalkan karcis
              </Tombol>
            )}
          </View>
        )}
        {aktif && !b.bisaBatal && b.status === 'TERJADWAL' && (
          <Teks s={13} c="tinta3">
            Pembatalan online ditutup 2 jam sebelum jadwal. Hubungi customer care 0851-2601-6909.
          </Teks>
        )}

        <Daftar style={{ paddingHorizontal: 16, paddingVertical: 12 }}>
          <Teks w={800} s={16} c="judul" style={{ marginBottom: 4 }}>
            Riwayat karcis
          </Teks>
          {b.riwayat.map((r, i) => (
            <Baris key={i} label={r.label} nilai={hariIni || r.waktu.slice(0, 10) === hariIniServer() ? jamWib(r.waktu) : `${r.waktu.slice(8, 10)}/${r.waktu.slice(5, 7)} ${jamWib(r.waktu)}`} num kecil />
          ))}
          {b.jumlahUbah > 0 && (
            <Teks s={13} c="tinta3" style={{ marginTop: 6 }}>
              Jadwal sudah dipindah {b.jumlahUbah} kali (maksimal 2).
            </Teks>
          )}
        </Daftar>
        <View style={{ height: 4, backgroundColor: w.meja }} />
      </Layar>

      {dialog && (
        <DialogBatal
          b={b}
          tutup={() => setDialog(false)}
          selesai={(x) => {
            setDialog(false);
            setB(x);
            snackbar({ pesan: 'Karcis dibatalkan, kuota dikembalikan.', aksi: { label: 'Daftar lagi', onPress: () => router.push('/daftar/pasien') } });
          }}
        />
      )}
    </>
  );
}
