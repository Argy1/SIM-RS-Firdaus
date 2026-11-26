/**
 * P12 · Pilih tanggal & sesi (langkah 4). Juga dipakai untuk pindah jadwal
 * (?ubah=KODE): draf diisi dari karcis lama lalu langsung memindahkan.
 */
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { Layar, TombolIkon } from '@/components/kerangka';
import { PenandaLangkah } from '@/components/langkah';
import { Galat, Memuat, Pesan, Pips, Potongan, Teks, Tombol, Chip } from '@/components/ui';
import { api, pesanGalat } from '@/lib/api';
import { aturDraf, tambahHari, useDraf } from '@/lib/draf';
import { jam, tanggalPanjang } from '@/lib/format';
import { useSnackbar } from '@/lib/penyedia';
import { FONT, useWarna } from '@/lib/tema';
import type { Booking, InfoBpjs, Ketersediaan, Pasien, Penjamin, Poli, Sesi } from '@/lib/tipe';
import { hariIniServer } from '@/lib/waktu';

const namaHari = (t: string) => new Intl.DateTimeFormat('id-ID', { weekday: 'short', timeZone: 'UTC' }).format(new Date(t + 'T00:00:00Z'));

export default function LangkahJadwal() {
  const w = useWarna();
  const { ubah } = useLocalSearchParams<{ ubah?: string }>();
  const snackbar = useSnackbar();
  const d = useDraf();
  const [siap, setSiap] = useState(!ubah);
  const [data, setData] = useState<Ketersediaan | null>(null);
  const [galat, setGalat] = useState<string | null>(null);
  const [tgl, setTgl] = useState<string | null>(d.sesi?.tanggal ?? null);
  const [sibuk, setSibuk] = useState(false);
  const kontrol = d.rujukan?.jenis === 'SURAT_KONTROL' ? d.rujukan.tglRencana : null;

  // Mode pindah jadwal: isi draf dari karcis lama.
  useEffect(() => {
    if (!ubah) return;
    (async () => {
      const b = await api<Booking>(`/booking/${ubah}`);
      const [pasien, poli, penjamin] = await Promise.all([api<Pasien[]>('/akun/pasien'), api<Poli[]>('/poli', { publik: true }), api<Penjamin[]>('/penjamin', { publik: true })]);
      let rujukan;
      if (b.penjamin.jenis === 'BPJS') {
        const info = await api<InfoBpjs>(`/akun/pasien/${b.pasien.id}/bpjs`);
        rujukan = info.rujukan.find((r) => r.noRujukan === (b.noRujukan ?? b.noSuratKontrol));
      }
      aturDraf({ pasien: pasien.find((p) => p.id === b.pasien.id), poli: poli.find((p) => p.kode === b.layanan?.poli.kode), penjamin: penjamin.find((p) => p.kode === b.penjamin.kode), rujukan, sesi: undefined, dokterId: undefined });
      setSiap(true);
    })().catch((e) => {
      setGalat(pesanGalat(e));
      setSiap(true);
    });
  }, [ubah]);

  useEffect(() => {
    if (!siap || !d.poli || !d.penjamin) return;
    const dari = kontrol ?? hariIniServer();
    const sampai = kontrol ?? tambahHari(dari, 13);
    api<Ketersediaan>(`/jadwal/ketersediaan?poli=${d.poli.kode}&penjamin=${d.penjamin.kode}&dari=${dari}&sampai=${sampai}`, { publik: true })
      .then((k) => {
        setData(k);
        const cocok = k.sesi.filter((s) => !d.dokterId || s.dokter.id === d.dokterId);
        setTgl((t) => t ?? cocok.find((s) => s.bisaDipesan)?.tanggal ?? cocok[0]?.tanggal ?? null);
      })
      .catch((e) => setGalat(pesanGalat(e)));
  }, [siap, d.poli, d.penjamin, d.dokterId, kontrol]);

  const hari = useMemo(() => {
    const dari = kontrol ?? hariIniServer();
    return Array.from({ length: kontrol ? 1 : 14 }, (_, i) => {
      const t = tambahHari(dari, i);
      const sesi = (data?.sesi ?? []).filter((s) => s.tanggal === t && (!d.dokterId || s.dokter.id === d.dokterId));
      return { t, sesi, bisa: sesi.some((s) => s.bisaDipesan) };
    });
  }, [data, kontrol, d.dokterId]);

  async function pindahkan() {
    if (!ubah || !d.sesi) return;
    setSibuk(true);
    try {
      const b = await api<Booking>(`/booking/${ubah}/ubah-jadwal`, { body: { sesiId: d.sesi.sesiId } });
      snackbar({ pesan: `Jadwal dipindah ke ${b.tanggalTeks}.` });
      router.dismissAll();
      router.push({ pathname: '/karcis/[kode]', params: { kode: b.kodeBooking, baru: '1' } });
    } catch (e) {
      setGalat(pesanGalat(e, 'Gagal memindahkan jadwal.'));
      setSibuk(false);
    }
  }

  const sesiHari = hari.find((h) => h.t === tgl)?.sesi ?? [];
  const hariLain = hari.find((h) => h.bisa && h.t !== tgl);

  return (
    <Layar
      judul={ubah ? 'Pindah jadwal' : 'Pilih jadwal dokter'}
      kanan={d.poli && !ubah ? <TombolIkon nama="stetoskop" label="Daftar dokter" onPress={() => router.push(`/poli/${d.poli!.kode}`)} /> : undefined}
      bawah={
        ubah ? (
          <Tombol sibuk={sibuk} nonaktif={!d.sesi} onPress={pindahkan}>
            Pindahkan jadwal
          </Tombol>
        ) : (
          <Tombol nonaktif={!d.sesi} onPress={() => router.push('/daftar/ringkasan')}>
            Lanjut ke ringkasan
          </Tombol>
        )
      }
    >
      <PenandaLangkah ke="jadwal" draf={d} ubah={ubah} />
      {galat && <Galat pesan={galat} />}
      {!siap || (!data && !galat) ? (
        <Memuat teks="Mencari jadwal & sisa kuota…" />
      ) : data ? (
        <>
          {kontrol && <Pesan ikon="kalender">{`Surat kontrol hanya berlaku pada ${tanggalPanjang(kontrol)}.`}</Pesan>}
          {d.dokterId && (
            <View style={{ flexDirection: 'row' }}>
              <Chip pilih onPress={() => aturDraf({ dokterId: undefined, sesi: undefined })}>
                {`${data.sesi.find((s) => s.dokter.id === d.dokterId)?.dokter.nama ?? 'Satu dokter'} · tampilkan semua`}
              </Chip>
            </View>
          )}
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingVertical: 2 }} style={{ marginHorizontal: -16 }} accessibilityRole="radiogroup" accessibilityLabel="Tanggal">
            <View style={{ width: 8 }} />
            {hari.map((h) => {
              const pilih = h.t === tgl;
              const kosong = h.sesi.length === 0;
              return (
                <Pressable
                  key={h.t}
                  onPress={kosong ? undefined : () => setTgl(h.t)}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: pilih, disabled: kosong }}
                  accessibilityLabel={`${tanggalPanjang(h.t)}${kosong ? ', tidak ada praktik' : h.bisa ? '' : ', penuh'}`}
                  style={{ width: 58, height: 68, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: pilih ? w.primer : kosong ? w.batal : w.kertas, borderWidth: pilih || kosong ? 0 : 1, borderColor: w.outlineChip }}
                >
                  <Teks w={700} s={12} style={{ color: pilih ? (w.onPrimer === '#FFFFFF' ? '#C9D6EE' : w.onPrimer) : w.tinta3 }}>
                    {namaHari(h.t)}
                  </Teks>
                  <Teks w={800} s={20} num style={{ color: pilih ? w.onPrimer : kosong ? w.tinta3 : w.tinta, textDecorationLine: kosong ? 'line-through' : 'none' }}>
                    {Number(h.t.slice(8))}
                  </Teks>
                </Pressable>
              );
            })}
            <View style={{ width: 8 }} />
          </ScrollView>
          {tgl && (
            <Teks w={700} s={16} c="tinta2">
              {tanggalPanjang(tgl)}
            </Teks>
          )}
          {sesiHari.length === 0 && <Teks s={16} c="tinta2">Tidak ada dokter praktik di hari ini. Pilih tanggal lain.</Teks>}
          {sesiHari.map((s: Sesi) => {
            const dipilih = d.sesi?.sesiId === s.sesiId;
            const label = s.sisa === 1 ? 'Tinggal 1' : `Sisa ${s.sisa} dari ${s.kuotaOnline}`;
            return (
              <Potongan key={s.sesiId} pilih={dipilih} penuh={!s.bisaDipesan} onPress={s.bisaDipesan ? () => aturDraf({ sesi: s }) : undefined} label={`${s.dokter.nama}, ${jam(s.jamMulai)}, ${s.bisaDipesan ? label : s.alasan}`}>
                <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8 }}>
                  <Teks w={800} s={16} c={s.bisaDipesan ? 'judul' : 'tinta3'} style={{ flex: 1 }}>
                    {s.dokter.nama}
                  </Teks>
                  <Teks w={800} s={15} num c={s.bisaDipesan ? 'tinta' : 'tinta3'}>
                    {jam(s.jamMulai)}–{s.selesaiTentatif ? 'selesai' : jam(s.jamSelesai)}
                  </Teks>
                </View>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 8, flexWrap: 'wrap' }}>
                  {s.bisaDipesan ? (
                    <>
                      <Pips sisa={s.sisa} total={s.kuotaOnline} />
                      <Teks w={s.sisa === 1 ? 800 : 600} s={13} c={s.sisa === 1 ? 'tinta' : 'tinta2'} num>
                        {label}
                      </Teks>
                    </>
                  ) : (
                    <Teks s={13} c="tinta3">
                      {s.alasan}
                      {hariLain && s.alasan?.includes('penuh') ? ` · coba ${namaHari(hariLain.t)} ${Number(hariLain.t.slice(8))}` : ''}
                    </Teks>
                  )}
                  {s.jenisKlinik !== 'REGULER' && (
                    <Teks s={13} c="tinta3">
                      · {s.jenisKlinik === 'EKSEKUTIF' ? 'Poli Eksekutif' : 'Sunday Clinic'}
                    </Teks>
                  )}
                  {dipilih && (
                    <View style={{ marginLeft: 'auto', backgroundColor: w.primer, borderRadius: 4, paddingHorizontal: 8, paddingVertical: 2 }}>
                      <Teks w={800} s={12} style={{ color: w.onPrimer, fontFamily: FONT[800] }}>
                        Dipilih
                      </Teks>
                    </View>
                  )}
                </View>
              </Potongan>
            );
          })}
        </>
      ) : null}
    </Layar>
  );
}
