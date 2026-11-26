/** P23 · Hemodialisa: jadwal rutin, konfirmasi hadir, ajukan tukar jadwal. */
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import { Field } from '@/components/field';
import { Layar } from '@/components/kerangka';
import { Lembar } from '@/components/lembar';
import { Baris, Butir, Daftar, Galat, Karcis, Kop, Memuat, Pesan, Sobek, SubJudul, Teks, Tombol } from '@/components/ui';
import { api, pesanGalat } from '@/lib/api';
import { jam, tanggalPendek } from '@/lib/format';
import { useMuat } from '@/lib/muat';
import { useSnackbar } from '@/lib/penyedia';
import { useWarna } from '@/lib/tema';
import type { DaftarSlot, JadwalHd } from '@/lib/tipe';

const NAMA_SHIFT = { PAGI: 'Shift 1 · pagi', SIANG: 'Shift 2 · siang', SORE: 'Shift 3 · sore' };
const tglTanpaHari = (t: string) => tanggalPendek(t).split(' ').slice(1).join(' ');

function LembarTukar({ kode, tanggalAsal, tutup, selesai }: { kode: string; tanggalAsal: string; tutup: () => void; selesai: () => void }) {
  const w = useWarna();
  const [slot, setSlot] = useState<DaftarSlot | null>(null);
  const [pilih, setPilih] = useState<string | null>(null);
  const [alasan, setAlasan] = useState('');
  const [galat, setGalat] = useState<string | null>(null);
  const [sibuk, setSibuk] = useState(false);
  useEffect(() => {
    api<DaftarSlot>('/penunjang/HD/slot', { publik: true }).then(setSlot).catch((e) => setGalat(pesanGalat(e)));
  }, []);
  const pilihan = slot?.slot.filter((s) => s.tanggal !== tanggalAsal && s.bisaDipesan).slice(0, 18) ?? [];
  async function kirim() {
    if (!pilih) return;
    setSibuk(true);
    try {
      await api(`/booking/${kode}/tukar`, { body: { slotId: pilih, alasan: alasan.trim() || undefined } });
      selesai();
    } catch (e) {
      setGalat(pesanGalat(e, 'Gagal mengirim permintaan.'));
      setSibuk(false);
    }
  }
  return (
    <Lembar buka tutup={tutup} judul="Tukar jadwal HD">
      <View style={{ gap: 12, paddingBottom: 4 }}>
        <Teks s={15} c="tinta2">
          Pilih shift pengganti. Petugas HD memastikan mesin tersedia sebelum menyetujui.
        </Teks>
        {!slot ? (
          <Memuat />
        ) : (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }} accessibilityRole="radiogroup">
            {pilihan.map((s) => (
              <Pressable
                key={s.id}
                onPress={() => setPilih(s.id)}
                accessibilityRole="radio"
                accessibilityState={{ checked: pilih === s.id }}
                style={{ width: '48%', borderRadius: 12, padding: 10, backgroundColor: pilih === s.id ? w.primer : w.kertas, borderWidth: pilih === s.id ? 0 : 1, borderColor: '#C3CAD6' }}
              >
                <Teks w={800} s={15} style={{ color: pilih === s.id ? w.onPrimer : w.tinta }}>
                  {s.hari} {Number(s.tanggal.slice(8))}
                </Teks>
                <Teks s={13} num style={{ color: pilih === s.id ? w.onPrimer : w.tinta2 }}>
                  {jam(s.jamMulai)} · sisa {s.sisa} mesin
                </Teks>
              </Pressable>
            ))}
          </View>
        )}
        <Field label="Alasan (opsional)" value={alasan} onChangeText={setAlasan} maxLength={200} placeholder="mis. ada acara keluarga" />
        {galat && <Pesan nada="galat">{galat}</Pesan>}
        <Tombol sibuk={sibuk} nonaktif={!pilih} onPress={kirim}>
          Ajukan tukar
        </Tombol>
      </View>
    </Lembar>
  );
}

export default function Hemodialisa() {
  const snackbar = useSnackbar();
  const m = useMuat(() => api<JadwalHd[]>('/hd/saya'), []);
  const [tukar, setTukar] = useState<{ kode: string; tanggal: string } | null>(null);
  const [sibuk, setSibuk] = useState<string | null>(null);

  async function konfirmasi(kode: string) {
    setSibuk(kode);
    try {
      await api(`/booking/${kode}/konfirmasi-hadir`, { body: {} });
      snackbar({ pesan: 'Kehadiran dikonfirmasi. Sampai jumpa di unit HD.' });
      m.segarkan();
    } catch (e) {
      snackbar({ pesan: pesanGalat(e, 'Gagal mengonfirmasi.') });
    } finally {
      setSibuk(null);
    }
  }

  return (
    <Layar judul="Hemodialisa" muatUlang={m.muatUlang} memuatUlang={m.memuatUlang}>
      {m.galat && !m.data ? (
        <Galat pesan={m.galat} ulang={m.segarkan} />
      ) : !m.data ? (
        <Memuat />
      ) : m.data.length === 0 ? (
        <Karcis>
          <Kop>Jadwal rutin HD</Kop>
          <Teks w={800} s={18} c="judul" style={{ marginTop: 10 }}>
            Belum ada jadwal hemodialisa
          </Teks>
          <Teks s={15} c="tinta2" style={{ marginTop: 4 }}>
            Jadwal rutin dibuat oleh unit HD setelah ada pengantar dokter. Hubungi unit HD di lantai 3.
          </Teks>
        </Karcis>
      ) : (
        m.data.map((j) => {
          const berikut = j.mendatang[0];
          return (
            <View key={j.pasien.id} style={{ gap: 12 }}>
              <Karcis style={{ paddingHorizontal: 20 }}>
                <Kop>Jadwal rutin HD</Kop>
                <Teks w={800} s={24} style={{ marginTop: 6, letterSpacing: -0.3 }}>
                  {j.namaHari.join(' & ')} · {NAMA_SHIFT[j.shift].split(' · ')[0]}
                </Teks>
                <Teks s={15} c="tinta2">
                  {j.pasien.nama}
                  {j.mesin ? ` · mesin ${j.mesin.replace('HD-0', '')}` : ''}
                </Teks>
                <Sobek tepi={20} />
                {berikut && (
                  <>
                    <Baris label="Berikutnya" nilai={`${berikut.hari} ${tglTanpaHari(berikut.tanggal)} · ${jam(berikut.jam)}`} num />
                    <Baris label="Datang" nilai="30 menit sebelumnya" />
                  </>
                )}
                <Baris label="Tempat" nilai={j.lokasi ?? 'Unit Hemodialisa'} />
                <Baris label="Bulan ini" nilai={`${j.bulanIni.selesai} dari ${j.bulanIni.total} sesi`} num />
              </Karcis>
              {berikut &&
                (berikut.dikonfirmasiPada ? (
                  <Pesan ikon="centang">{`Kehadiran ${berikut.hari} sudah dikonfirmasi. Bawa buku catatan HD.`}</Pesan>
                ) : (
                  <Daftar style={{ padding: 16, gap: 12 }}>
                    <Teks s={15} c="tinta2">
                      <Teks w={800} s={15}>Konfirmasi kehadiran {berikut.hari}.</Teks> Bila tidak bisa, ajukan tukar jadwal paling lambat sehari sebelumnya pukul 18.00.
                    </Teks>
                    <Tombol besar sibuk={sibuk === berikut.kodeBooking} onPress={() => konfirmasi(berikut.kodeBooking)}>
                      Saya hadir {berikut.hari}
                    </Tombol>
                  </Daftar>
                ))}
              <SubJudul>Jadwal mendatang</SubJudul>
              <Daftar>
                {j.mendatang.map((x, i) => (
                  <Butir
                    key={x.kodeBooking}
                    ikon="tetes"
                    judul={`${x.hari}, ${tglTanpaHari(x.tanggal)} · ${jam(x.jam)}`}
                    sub={x.tukar ? `Minta tukar ke ${tanggalPendek(x.tukar.tanggal)} ${jam(x.tukar.jam)} · menunggu petugas HD` : x.dikonfirmasiPada ? 'Sudah konfirmasi hadir' : 'Belum konfirmasi'}
                    kanan={
                      !x.tukar && x.status === 'TERJADWAL' ? (
                        <Tombol jenis="teks" penuh={false} onPress={() => setTukar({ kode: x.kodeBooking, tanggal: x.tanggal })}>
                          Tukar
                        </Tombol>
                      ) : (
                        <View />
                      )
                    }
                    akhir={i === j.mendatang.length - 1}
                  />
                ))}
              </Daftar>
              {j.mendatang.length === 0 && (
                <Teks s={15} c="tinta3">
                  Belum ada jadwal mendatang.
                </Teks>
              )}
            </View>
          );
        })
      )}
      <Tombol jenis="teks" onPress={() => router.navigate('/karcis')}>
        Lihat semua karcis
      </Tombol>
      {tukar && (
        <LembarTukar
          kode={tukar.kode}
          tanggalAsal={tukar.tanggal}
          tutup={() => setTukar(null)}
          selesai={() => {
            setTukar(null);
            snackbar({ pesan: 'Permintaan tukar dikirim ke petugas HD.' });
            m.segarkan();
          }}
        />
      )}
    </Layar>
  );
}
