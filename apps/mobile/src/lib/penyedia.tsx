/**
 * Sesi login, snackbar, dan penjaga latar: notifikasi push dari ruang akun:ID dan
 * notifikasi antrean yang menempel di layar kunci selama pasien menunggu.
 */
import * as SecureStore from 'expo-secure-store';
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';
import { Portal, Snackbar } from 'react-native-paper';
import { AntreanLive, type DataAntreanLive } from '../../modules/antrean-live';
import { ambilSesi, api, dengarSesi, type Sesi } from './api';
import { jam, jamWib } from './format';
import { saluranDari, tampilkanNotif, tujuanDari } from './notif';
import { ambilSoket, gabungRuang } from './realtime';
import type { Booking } from './tipe';
import { FONT, useWarna } from './tema';

/** Pasien bisa mematikan antrean di layar kunci dari Profil & pengaturan. */
export const KUNCI_LAYAR_KUNCI = 'fc.antreanLayarKunci';

type SnackbarIsi = { pesan: string; aksi?: { label: string; onPress: () => void } };

const KonteksSesi = createContext<Sesi | null>(null);
const KonteksSnackbar = createContext<(s: SnackbarIsi) => void>(() => {});
const KonteksNotif = createContext<{ belumDibaca: number; segarkan: () => void }>({ belumDibaca: 0, segarkan: () => {} });

export const useSesi = () => useContext(KonteksSesi);
export const useSnackbar = () => useContext(KonteksSnackbar);
export const useNotifBelumDibaca = () => useContext(KonteksNotif);

export function PenyediaAplikasi({ children }: { children: ReactNode }) {
  const w = useWarna();
  const [sesi, setSesi] = useState<Sesi | null>(ambilSesi());
  const [snack, setSnack] = useState<(SnackbarIsi & { id: number }) | null>(null);
  const [belumDibaca, setBelumDibaca] = useState(0);

  useEffect(() => dengarSesi(setSesi), []);

  const tampilkan = useCallback((s: SnackbarIsi) => setSnack({ ...s, id: Date.now() }), []);

  const segarkanNotif = useCallback(() => {
    if (!ambilSesi()) return;
    api<{ belumDibaca?: number; data?: unknown[] } | unknown[]>('/notifikasi')
      .then((r) => {
        if (Array.isArray(r)) setBelumDibaca((r as { dibacaPada: string | null }[]).filter((n) => !n.dibacaPada).length);
        else setBelumDibaca(r.belumDibaca ?? 0);
      })
      .catch(() => {});
  }, []);

  // Push dari server lewat ruang akun:ID → notifikasi Android di saluran yang sesuai.
  useEffect(() => {
    if (!sesi) return;
    segarkanNotif();
    const s = ambilSoket();
    const lepas = gabungRuang(`akun:${sesi.akunId}`);
    const terima = (d: { judul: string; isi: string; templateKode: string; kodeBooking: string | null; hasilId: string | null }) => {
      tampilkanNotif({ judul: d.judul, isi: d.isi, saluran: saluranDari(d.templateKode), url: tujuanDari(d) }).catch(() => {});
      segarkanNotif();
    };
    s.on('notifikasi', terima);
    return () => {
      lepas();
      s.off('notifikasi', terima);
    };
  }, [sesi, segarkanNotif]);

  return (
    <KonteksSesi.Provider value={sesi}>
      <KonteksSnackbar.Provider value={tampilkan}>
        <KonteksNotif.Provider value={{ belumDibaca, segarkan: segarkanNotif }}>
          {children}
          {sesi && <PenjagaAntrean />}
          <Portal>
            <Snackbar
              key={snack?.id}
              visible={!!snack}
              onDismiss={() => setSnack(null)}
              duration={5000}
              style={{ backgroundColor: w.snackbar, borderRadius: 6, marginBottom: 90 }}
              theme={{ fonts: { bodyMedium: { fontFamily: FONT[500] } } }}
              action={snack?.aksi ? { label: snack.aksi.label, onPress: snack.aksi.onPress, textColor: '#B7C8E9' } : undefined}
            >
              {snack?.pesan ?? ''}
            </Snackbar>
          </Portal>
        </KonteksNotif.Provider>
      </KonteksSnackbar.Provider>
    </KonteksSesi.Provider>
  );
}

const SEGMEN = 12;

/** Isi notifikasi menempel dari booking poli yang sedang menunggu. */
function isiLive(b: Booking): DataAntreanLive | null {
  const a = b.antrean;
  const nomor = b.nomorAntrean ?? '';
  const lokasi = b.layanan?.poli.lokasi ?? b.layanan?.poli.nama ?? '';
  const poli = b.layanan ? `Poli ${b.layanan.poli.nama}` : '';
  const checkIn = b.riwayat.find((r) => r.ke === 'CHECK_IN');
  const kiri = checkIn ? `Check-in ${jamWib(checkIn.waktu)}` : 'Sudah check-in';
  if (b.status === 'SELESAI') {
    return { kode: b.kodeBooking, judul: 'Selesai dilayani', isi: 'Terima kasih. Bila ada resep, ambil di Farmasi Lantai 1.', kiri: poli, kanan: '', terisi: SEGMEN, total: SEGMEN, nomorAnda: nomor, giliran: false, selesai: true };
  }
  if (!a) return null;
  const total = Math.min(SEGMEN, Math.max(1, a.antreanDiDepan + 1, b.urutan ?? 1));
  const terisi = Math.max(0, total - a.antreanDiDepan - 1);
  if (a.giliranAnda || b.status === 'DIPANGGIL' || b.status === 'DILAYANI') {
    return { kode: b.kodeBooking, judul: `Giliran Anda · ${nomor}`, isi: `Silakan masuk ${lokasi}`, kiri, kanan: 'sekarang', terisi: total, total, nomorAnda: nomor, giliran: true };
  }
  const judul = a.antreanDiDepan === 0 ? `Anda berikutnya · ${nomor}` : `${a.antreanDiDepan} nomor lagi · Anda ${nomor}`;
  const isi = a.sedangDipanggil ? `Sedang dipanggil ${a.sedangDipanggil} · ${poli}, ${lokasi}` : `Praktik ${(b.layanan?.jamPraktik ?? '').split('–').map(jam).join('–')} · ${poli}, ${lokasi}`;
  const kanan = a.sedangDipanggil ? `± ${Math.max(1, a.perkiraanMenit)} mnt lagi` : b.estimasiJam ? `± ${jam(b.estimasiJam)}` : '';
  return { kode: b.kodeBooking, judul, isi, kiri, kanan, terisi, total, nomorAnda: nomor, giliran: false };
}

/**
 * Selama ada karcis poli hari ini yang sudah check-in, aplikasi memasang notifikasi
 * menempel dan mendengarkan ruang poli & booking untuk memperbaruinya.
 */
function PenjagaAntrean() {
  const [kode, setKode] = useState<string | null>(null);
  const [poli, setPoli] = useState<string | null>(null);
  const dimulai = useRef<string | null>(null);
  const terakhir = useRef('');

  const cariKarcis = useCallback(async () => {
    try {
      const daftar = await api<Booking[]>('/booking?status=aktif');
      const tunggu = daftar.find((b) => b.jenis === 'POLI' && ['CHECK_IN', 'DIPANGGIL', 'DILAYANI'].includes(b.status));
      setKode(tunggu?.kodeBooking ?? null);
      setPoli(tunggu?.layanan?.poli.kode ?? null);
      if (!tunggu && dimulai.current) {
        // Karcis yang tadinya menunggu sudah tidak aktif: cek apakah selesai dilayani.
        const b = await api<Booking>(`/booking/${dimulai.current}`).catch(() => null);
        if (b?.status === 'SELESAI') AntreanLive.selesai(isiLive(b)!);
        else AntreanLive.hentikan();
        dimulai.current = null;
      }
    } catch {
      /* jaringan putus: coba lagi saat aplikasi aktif */
    }
  }, []);

  const perbarui = useCallback(async () => {
    if (!kode) return;
    try {
      const b = await api<Booking>(`/booking/${kode}`);
      const isi = isiLive(b);
      if (!isi) return;
      if (b.status === 'SELESAI') {
        AntreanLive.selesai(isi);
        dimulai.current = null;
        setKode(null);
        return;
      }
      if ((await SecureStore.getItemAsync(KUNCI_LAYAR_KUNCI)) === '0') return;
      const kunci = JSON.stringify(isi);
      if (kunci === terakhir.current) return;
      terakhir.current = kunci;
      if (dimulai.current !== kode) {
        AntreanLive.mulai(isi);
        dimulai.current = kode;
      } else AntreanLive.perbarui(isi);
    } catch {
      /* abaikan; pembaruan berikutnya akan mencoba lagi */
    }
  }, [kode]);

  useEffect(() => {
    cariKarcis();
    const t = setInterval(cariKarcis, 60_000);
    const sub = AppState.addEventListener('change', (s) => s === 'active' && cariKarcis());
    return () => {
      clearInterval(t);
      sub.remove();
    };
  }, [cariKarcis]);

  useEffect(() => {
    if (!kode) return;
    perbarui();
    const s = ambilSoket();
    const lepas = [gabungRuang(`booking:${kode}`), poli ? gabungRuang(`poli:${poli}`) : () => {}];
    const terima = (d: { kodeBooking?: string; poliKode?: string }) => {
      if (d?.kodeBooking === kode || (poli && d?.poliKode === poli)) {
        perbarui();
        if (d?.kodeBooking === kode) cariKarcis();
      }
    };
    s.on('antrean', terima);
    return () => {
      lepas.forEach((f) => f());
      s.off('antrean', terima);
    };
  }, [kode, poli, perbarui, cariKarcis]);

  return null;
}
