/** P6 · Beranda "Hari ini": karcis hari ini urut menurut jam, berikutnya, dan Daftar berobat. */
import { router } from 'expo-router';
import { useState } from 'react';
import { Linking, View } from 'react-native';
import { FAB } from 'react-native-paper';
import { Ikon, type NamaIkon } from '@/components/ikon';
import { Layar, TombolIkon } from '@/components/kerangka';
import { PotonganRencana, StatusChip, namaLayanan } from '@/components/karcis';
import { Lembar } from '@/components/lembar';
import { Avatar, Butir, Daftar, Galat, Kosong, Memuat, Pesan, SubJudul, Teks, Tombol } from '@/components/ui';
import { api } from '@/lib/api';
import { jam, salam, tanggalPanjang } from '@/lib/format';
import { useMuat } from '@/lib/muat';
import { useJamServer } from '@/lib/waktu';
import { useNotifBelumDibaca } from '@/lib/penyedia';
import { FONT, useWarna } from '@/lib/tema';
import type { Akun, Booking, Pasien } from '@/lib/tipe';
import { hariIniServer } from '@/lib/waktu';

const LAYANAN: { href: string; ikon: NamaIkon; judul: string; ket: string }[] = [
  { href: '/daftar/pasien', ikon: 'stetoskop', judul: 'Poli spesialis', ket: '18 poli · umum, BPJS, asuransi' },
  { href: '/penunjang/periksa?unit=lab', ikon: 'lab', judul: 'Laboratorium', ket: 'Tanpa jam, datang 07.00–21.00' },
  { href: '/penunjang/periksa?unit=radiologi', ikon: 'scan', judul: 'Radiologi & CT', ket: 'Perlu pengantar · pilih jam' },
  { href: '/penunjang/mcu', ikon: 'hati', judul: 'Medical check-up', ket: 'Paket Silver sampai Platinum' },
  { href: '/penunjang/hd', ikon: 'tetes', judul: 'Hemodialisa', ket: 'Jadwal rutin & tukar jadwal' },
  { href: '/penunjang/rehab', ikon: 'gerak', judul: 'Rehab medik', ket: 'Paket sesi fisioterapi' },
];

const kunciJam = (b: Booking) => b.penunjang?.jam ?? b.layanan?.jamPraktik.slice(0, 5) ?? b.estimasiJam ?? b.penunjang?.jamBuka ?? '99';

export default function Beranda() {
  const kini = useJamServer(60_000);
  const w = useWarna();
  const { belumDibaca } = useNotifBelumDibaca();
  const [lembar, setLembar] = useState(false);
  const m = useMuat(
    () => Promise.all([api<Akun>('/akun/saya'), api<Booking[]>('/booking?status=aktif'), api<Pasien[]>('/akun/pasien')]),
    [],
    { saatFokus: true },
  );
  const [akun, booking, pasien] = m.data ?? [null, null, null];
  const hariIni = hariIniServer();
  const hari = (booking ?? []).filter((b) => b.tanggal.slice(0, 10) === hariIni).sort((a, b) => kunciJam(a).localeCompare(kunciJam(b)));
  const nanti = (booking ?? []).filter((b) => b.tanggal.slice(0, 10) > hariIni).slice(0, 4);
  const perluCheckIn = hari.some((b) => b.jenis === 'POLI' && b.status === 'TERJADWAL');
  const nama = akun?.nama ?? pasien?.[0]?.nama ?? 'Pasien';

  return (
    <View style={{ flex: 1 }}>
      <Layar
        judul="Hari ini"
        kembali={false}
        muatUlang={m.muatUlang}
        memuatUlang={m.memuatUlang}
        kanan={
          <>
            <TombolIkon nama="lonceng" label={`Notifikasi${belumDibaca ? `, ${belumDibaca} belum dibaca` : ''}`} titik={belumDibaca > 0} onPress={() => router.push('/notifikasi')} />
            <View style={{ marginLeft: 2 }}>
              <Avatar nama={nama} ukuran={36} />
            </View>
          </>
        }
        style={{ paddingBottom: 110 }}
      >
        {m.memuat ? (
          <Memuat />
        ) : m.galat && !m.data ? (
          <Galat pesan={m.galat} ulang={m.segarkan} />
        ) : (
          <>
            <Teks s={15} c="tinta2" style={{ marginTop: -4 }}>
              {tanggalPanjang(hariIni)} · {salam(kini ?? undefined)}, <Teks w={800} s={15} c="judul">{nama.split(' ')[0]}</Teks>
            </Teks>
            {akun?.diblokirSampai && <Pesan nada="peringatan">Pendaftaran online Anda sedang dibatasi karena beberapa kali tidak hadir. Silakan daftar langsung di loket.</Pesan>}
            {pasien?.length === 0 && (
              <Pesan ikon="keluarga">
                <View style={{ gap: 4 }}>
                  <Teks s={14} c="tinta2">
                    Data pasien belum ada di akun ini.
                  </Teks>
                  <Teks w={800} s={14} c="primer" onPress={() => router.push({ pathname: '/hubungkan', params: { awal: '1' } })} accessibilityRole="link">
                    Tambahkan data pasien
                  </Teks>
                </View>
              </Pesan>
            )}

            {hari.length > 0 ? (
              hari.map((b) => <PotonganRencana key={b.id} b={b} />)
            ) : (
              <Kosong judul="Tidak ada jadwal hari ini" ket="Daftar berobat dari rumah, lalu datang sesuai perkiraan jam dilayani." ikon="kalender" />
            )}
            {perluCheckIn && (
              <Pesan>
                <Teks s={14} c="tinta2">
                  Check-in di kiosk lobi mulai <Teks w={800} s={14}>60 menit</Teks> sebelum perkiraan jam dilayani. Setelah check-in, antrean muncul di layar kunci.
                </Teks>
              </Pesan>
            )}

            {nanti.length > 0 && (
              <>
                <SubJudul>Berikutnya</SubJudul>
                <Daftar>
                  {nanti.map((b, i) => (
                    <Butir
                      key={b.id}
                      ikon={b.jenis === 'POLI' ? 'kalender' : b.jenis === 'LAB' ? 'lab' : b.jenis === 'RADIOLOGI' ? 'scan' : b.jenis === 'MCU' ? 'hati' : b.jenis === 'HD' ? 'tetes' : 'gerak'}
                      judul={namaLayanan(b)}
                      sub={`${b.hari}, ${b.tanggalTeks.split(', ')[1] ?? ''}${b.layanan ? ` · ${jam(b.layanan.jamPraktik.slice(0, 5))}` : b.penunjang?.jam ? ` · ${jam(b.penunjang.jam)}` : ''} · ${b.pasien.nama.split(' ')[0]}`}
                      kanan={<StatusChip status={b.status} />}
                      onPress={() => router.push(`/karcis/${b.kodeBooking}`)}
                      akhir={i === nanti.length - 1}
                    />
                  ))}
                </Daftar>
                {(booking?.length ?? 0) > hari.length + nanti.length && (
                  <Tombol jenis="teks" onPress={() => router.navigate('/karcis')}>
                    Semua karcis aktif
                  </Tombol>
                )}
              </>
            )}

            <SubJudul>Darurat & informasi</SubJudul>
            <Daftar>
              <Butir
                kiri={
                  <View style={{ width: 40, height: 40, borderRadius: 12, backgroundColor: w.merahTipis, alignItems: 'center', justifyContent: 'center' }}>
                    <Ikon nama="telepon" ukuran={20} warna={w.merah} />
                  </View>
                }
                judul="IGD 24 jam"
                sub="Telepon SPGDT 0881-0248-10345"
                onPress={() => Linking.openURL('tel:0881024810345')}
              />
              <Butir ikon="kasur" judul="Info RS & rawat inap" sub="Kamar tersedia, lokasi, kontak" onPress={() => router.push('/info-rs')} akhir />
            </Daftar>
          </>
        )}
      </Layar>

      <FAB
        icon={({ color }) => <Ikon nama="plus" ukuran={22} warna={color} tebal={2.2} />}
        label="Daftar berobat"
        onPress={() => setLembar(true)}
        color={w.onPrimer}
        style={{ position: 'absolute', right: 16, bottom: 16, backgroundColor: w.primer, borderRadius: 16 }}
        theme={{ fonts: { labelLarge: { fontFamily: FONT[800], fontSize: 15, fontWeight: 'normal', letterSpacing: 0, lineHeight: 20 } } }}
        accessibilityLabel="Daftar berobat"
      />

      <Lembar buka={lembar} tutup={() => setLembar(false)} judul="Daftar berobat">
        {LAYANAN.map((l, i) => (
          <Butir
            key={l.judul}
            ikon={l.ikon}
            judul={l.judul}
            sub={l.ket}
            akhir={i === LAYANAN.length - 1}
            onPress={() => {
              setLembar(false);
              router.push(l.href as never);
            }}
          />
        ))}
      </Lembar>
    </View>
  );
}
