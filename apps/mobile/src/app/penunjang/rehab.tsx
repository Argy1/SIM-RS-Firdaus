/** P24 · Rehab medik: kartu sesi berlubang dan pilih jadwal sesi berikutnya. */
import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { Layar } from '@/components/kerangka';
import { Bagian, GridJam, PilihTanggal } from '@/components/penunjang';
import { Baris, Galat, Karcis, Kop, Label, Memuat, Pesan, Sobek, Teks, Tombol } from '@/components/ui';
import { api, pesanGalat } from '@/lib/api';
import { jam, tanggalPendek } from '@/lib/format';
import { useMuat } from '@/lib/muat';
import { useWarna } from '@/lib/tema';
import type { Booking, DaftarSlot, PaketTerapi } from '@/lib/tipe';

function KartuSesi({ p }: { p: PaketTerapi }) {
  const w = useWarna();
  const berikut = p.sesi.find((s) => ['TERJADWAL', 'CHECK_IN'].includes(s.status));
  return (
    <Karcis style={{ paddingHorizontal: 20 }}>
      <Kop>Rehab medik · paket {p.jumlahSesi} sesi</Kop>
      <Teks w={800} s={24} style={{ marginTop: 6, letterSpacing: -0.3 }}>
        {p.layanan.nama}
      </Teks>
      <Teks s={15} c="tinta2">
        {p.pasien.nama}
        {p.dokter ? ` · rujukan ${p.dokter.split(',')[0]}` : ''}
      </Teks>
      <Sobek tepi={20} />
      <Label>Kartu sesi</Label>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginTop: 10, rowGap: 12 }} accessibilityLabel={`${p.selesai} dari ${p.jumlahSesi} sesi selesai`}>
        {Array.from({ length: p.jumlahSesi }, (_, i) => {
          const s = p.sesi.find((x) => x.sesiKe === i + 1);
          const selesai = s?.status === 'SELESAI';
          const terjadwal = s && !selesai;
          return (
            <View key={i} style={{ width: '25%', alignItems: 'center', gap: 4 }}>
              <View
                style={{
                  width: 44,
                  height: 44,
                  borderRadius: 22,
                  alignItems: 'center',
                  justifyContent: 'center',
                  backgroundColor: selesai ? w.meja : terjadwal ? w.tipis : 'transparent',
                  borderWidth: selesai ? 0 : terjadwal ? 3 : 2,
                  borderColor: terjadwal ? w.primer : w.titik,
                  borderStyle: selesai || terjadwal ? 'solid' : 'dashed',
                  // Lubang yang sudah ditekan: bayangan dalam tiruan lewat tepi atas gelap.
                  borderTopWidth: selesai ? 3 : undefined,
                  borderTopColor: selesai ? 'rgba(15,31,61,0.28)' : undefined,
                }}
              >
                <Teks w={800} s={15} c={terjadwal ? 'primer' : 'tinta3'} style={{ opacity: selesai ? 0 : 1 }}>
                  {i + 1}
                </Teks>
              </View>
              <Teks w={700} s={12} c="tinta3" num>
                {s ? tanggalPendek(s.tanggal).split(' ').slice(1, 3).join(' ') : 'pilih'}
              </Teks>
            </View>
          );
        })}
      </View>
      <Sobek tepi={20} />
      {berikut && <Baris label={`Sesi ${berikut.sesiKe}`} nilai={`${tanggalPendek(berikut.tanggal)} · ${jam(berikut.jam ?? '')}`} num />}
      <Baris label="Tempat" nilai={p.unit.lokasi ?? '-'} />
      <Baris label="Sisa sesi" nilai={`${p.jumlahSesi - p.selesai} dari ${p.jumlahSesi}`} num />
      {p.berlakuSampai && <Baris label="Rujukan berlaku" nilai={`s.d. ${tanggalPendek(p.berlakuSampai)}`} num />}
    </Karcis>
  );
}

export default function Rehab() {
  const m = useMuat(() => Promise.all([api<PaketTerapi[]>('/terapi/saya'), api<DaftarSlot>('/penunjang/REHAB/slot', { publik: true })]), []);
  const [data, slot] = m.data ?? [null, null];
  const [tanggal, setTanggal] = useState<string | null>(null);
  const [slotId, setSlotId] = useState<string | null>(null);
  const [galat, setGalat] = useState<string | null>(null);
  const [sibuk, setSibuk] = useState(false);
  const paket = data?.[0];
  const bisaPilih = paket && paket.sesi.length < paket.jumlahSesi;
  const sesiBerikut = paket ? Math.max(0, ...paket.sesi.map((s) => s.sesiKe ?? 0)) + 1 : 1;
  const terjadwal = paket ? paket.sesi.filter((s) => s.status !== 'SELESAI').length : 0;

  async function pilihSesi() {
    if (!paket || !slotId) return;
    setSibuk(true);
    setGalat(null);
    try {
      const b = await api<Booking>(`/terapi/${paket.id}/sesi`, { body: { slotId } });
      router.dismissAll();
      router.push({ pathname: '/karcis/[kode]', params: { kode: b.kodeBooking, baru: '1' } });
    } catch (e) {
      setGalat(pesanGalat(e, 'Gagal memilih jadwal.'));
      setSibuk(false);
    }
  }

  return (
    <Layar
      judul="Rehab medik"
      muatUlang={m.muatUlang}
      memuatUlang={m.memuatUlang}
      bawah={
        paket && bisaPilih ? (
          <Tombol besar sibuk={sibuk} nonaktif={!slotId} onPress={pilihSesi}>
            {sibuk ? 'Menyimpan…' : `Simpan jadwal sesi ${sesiBerikut}`}
          </Tombol>
        ) : undefined
      }
    >
      {m.galat && !m.data ? (
        <Galat pesan={m.galat} ulang={m.segarkan} />
      ) : !data ? (
        <Memuat />
      ) : !paket ? (
        <Karcis>
          <Kop>Rehab medik</Kop>
          <Teks w={800} s={18} c="judul" style={{ marginTop: 10 }}>
            Belum ada paket terapi
          </Teks>
          <Teks s={15} c="tinta2" style={{ marginTop: 4 }}>
            Paket sesi dibuat setelah konsultasi dengan dokter rehab medik. Daftar ke Poli Rehabilitasi Medik terlebih dahulu.
          </Teks>
        </Karcis>
      ) : (
        <>
          <KartuSesi p={paket} />
          {bisaPilih ? (
            <>
              <Bagian nomor={1} judul={`Pilih tanggal sesi ${sesiBerikut}`} ket={`Terapi ${paket.layanan.durasiMenit} menit.${terjadwal ? ' Sesi yang sudah terjadwal tetap berlaku.' : ''}`}>
                {slot ? <PilihTanggal slot={slot.slot} nilai={tanggal} onPilih={(t) => { setTanggal(t); setSlotId(null); }} /> : <Memuat />}
              </Bagian>
              {tanggal && slot && (
                <Bagian nomor={2} judul="Pilih jam">
                  <GridJam slot={slot.slot.filter((s) => s.tanggal === tanggal)} nilai={slotId} onPilih={(s) => setSlotId(s.id)} />
                </Bagian>
              )}
            </>
          ) : (
            <Pesan>Semua sesi sudah dijadwalkan. Kontrol ke dokter rehab medik bila perlu paket baru.</Pesan>
          )}
          {galat && <Pesan nada="galat">{galat}</Pesan>}
        </>
      )}
    </Layar>
  );
}
