/**
 * Empat saluran push Android (DESIGN.md → Android app) dan penampil notifikasi.
 * Pesan datang dari server lewat ruang realtime akun:ID (template yang sama dengan
 * WhatsApp); push saat aplikasi tertutup menunggu akun Firebase (FCM).
 */
import * as Notifications from 'expo-notifications';
import { router } from 'expo-router';
import { Platform } from 'react-native';
import { AntreanLive, antreanLiveTersedia } from '../../modules/antrean-live';

export type Saluran = 'antrean' | 'jadwal' | 'hasil' | 'pengingat';

export const SALURAN: Record<Saluran, { nama: string; ket: string }> = {
  antrean: { nama: 'Antrean', ket: '3 nomor lagi, giliran Anda, dilewati, selesai' },
  jadwal: { nama: 'Perubahan jadwal', ket: 'Dokter cuti, sesi dipindah, booking dibatalkan rumah sakit' },
  hasil: { nama: 'Hasil pemeriksaan', ket: 'Hasil lab, radiologi, atau MCU selesai divalidasi dokter' },
  pengingat: { nama: 'Pengingat & tagihan', ket: 'Pengingat H-1, batas bayar MCU, konfirmasi hadir HD' },
};

/** Kode template server → saluran Android. */
export function saluranDari(kode: string | null | undefined): Saluran {
  switch (kode) {
    case 'GILIRAN_DEKAT':
    case 'DIPANGGIL':
      return 'antrean';
    case 'DOKTER_CUTI':
    case 'BOOKING_BATAL':
    case 'JADWAL_DIUBAH':
      return 'jadwal';
    case 'HASIL_TERBIT':
      return 'hasil';
    default:
      return 'pengingat';
  }
}

/** Tujuan saat notifikasi diketuk. */
export function tujuanDari(d: { templateKode?: string | null; kodeBooking?: string | null; hasilId?: string | null }) {
  if (d.templateKode === 'HASIL_TERBIT' && d.hasilId) return `/hasil/${d.hasilId}`;
  if (d.templateKode === 'DOKTER_CUTI' && d.kodeBooking) return `/karcis/${d.kodeBooking}?pindah=1`;
  if (d.kodeBooking) return `/karcis/${d.kodeBooking}`;
  return '/notifikasi';
}

let siap = false;

export async function siapkanNotifikasi() {
  if (siap) return;
  siap = true;
  Notifications.setNotificationHandler({
    handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }),
  });
  if (Platform.OS !== 'android') return;
  await Promise.all([
    Notifications.setNotificationChannelAsync('antrean', {
      name: SALURAN.antrean.nama,
      description: SALURAN.antrean.ket,
      importance: Notifications.AndroidImportance.MAX,
      vibrationPattern: [0, 280, 160, 280],
      bypassDnd: true,
      lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC,
      lightColor: '#F37A74',
    }),
    Notifications.setNotificationChannelAsync('jadwal', {
      name: SALURAN.jadwal.nama,
      description: SALURAN.jadwal.ket,
      importance: Notifications.AndroidImportance.HIGH,
      vibrationPattern: [0, 250],
      lockscreenVisibility: Notifications.AndroidNotificationVisibility.PRIVATE,
    }),
    Notifications.setNotificationChannelAsync('hasil', {
      name: SALURAN.hasil.nama,
      description: SALURAN.hasil.ket,
      importance: Notifications.AndroidImportance.DEFAULT,
      lockscreenVisibility: Notifications.AndroidNotificationVisibility.PRIVATE,
    }),
    Notifications.setNotificationChannelAsync('pengingat', {
      name: SALURAN.pengingat.nama,
      description: SALURAN.pengingat.ket,
      importance: Notifications.AndroidImportance.DEFAULT,
      lockscreenVisibility: Notifications.AndroidNotificationVisibility.PRIVATE,
    }),
  ]);
  await Promise.all([
    Notifications.setNotificationCategoryAsync('antrean', [
      { identifier: 'lihat', buttonTitle: 'Lihat karcis', options: { opensAppToForeground: true } },
      { identifier: 'arah', buttonTitle: 'Arah ke ruang', options: { opensAppToForeground: true } },
    ]),
    Notifications.setNotificationCategoryAsync('jadwal', [
      { identifier: 'pindah', buttonTitle: 'Pindah jadwal', options: { opensAppToForeground: true } },
      { identifier: 'lihat', buttonTitle: 'Lihat karcis', options: { opensAppToForeground: true } },
    ]),
    Notifications.setNotificationCategoryAsync('hasil', [{ identifier: 'lihat', buttonTitle: 'Lihat hasil', options: { opensAppToForeground: true } }]),
    Notifications.setNotificationCategoryAsync('pengingat', [{ identifier: 'lihat', buttonTitle: 'Lihat rencana', options: { opensAppToForeground: true } }]),
  ]);
}

export async function mintaIzinNotifikasi() {
  const s = await Notifications.getPermissionsAsync();
  if (s.granted) return true;
  if (!s.canAskAgain) return false;
  return (await Notifications.requestPermissionsAsync()).granted;
}

const AKSI: Record<Saluran, (url: string) => { label: string; url: string }[]> = {
  antrean: (url) => [
    { label: 'Lihat karcis', url },
    { label: 'Arah ke ruang', url: `${url}${url.includes('?') ? '&' : '?'}arah=1` },
  ],
  jadwal: (url) => [
    { label: 'Pindah jadwal', url: `${url.split('?')[0]}?pindah=1` },
    { label: 'Lihat karcis', url: url.split('?')[0] },
  ],
  hasil: (url) => [{ label: 'Lihat hasil', url }],
  pengingat: (url) => [{ label: 'Lihat rencana', url }],
};

export async function tampilkanNotif(p: { judul: string; isi: string; saluran: Saluran; url: string }) {
  // APK: dipasang langsung oleh modul native (bunyi & heads-up mengikuti saluran Android).
  if (antreanLiveTersedia) {
    AntreanLive.pesan({ saluran: p.saluran, judul: p.judul, isi: p.isi, url: p.url, aksi: AKSI[p.saluran](p.url) });
    return;
  }
  await Notifications.scheduleNotificationAsync({
    content: {
      title: p.judul,
      body: p.isi,
      data: { url: p.url },
      categoryIdentifier: p.saluran,
      color: '#1C3968',
      // Tanpa `sound`, expo-notifications menandai notifikasi SILENT sehingga tidak muncul sebagai heads-up.
      sound: true,
      priority: p.saluran === 'antrean' || p.saluran === 'jadwal' ? Notifications.AndroidNotificationPriority.MAX : Notifications.AndroidNotificationPriority.DEFAULT,
      vibrate: p.saluran === 'antrean' ? [0, 280, 160, 280] : undefined,
    },
    trigger: Platform.OS === 'android' ? { channelId: p.saluran } : null,
  });
}

/** Ketukan notifikasi / tombolnya → buka layar yang sesuai. */
export function dengarKetukan() {
  const buka = (r: Notifications.NotificationResponse | null) => {
    if (!r) return;
    const url = (r.notification.request.content.data?.url as string | undefined) ?? '/notifikasi';
    const aksi = r.actionIdentifier;
    const tujuan = aksi === 'arah' ? `${url}${url.includes('?') ? '&' : '?'}arah=1` : aksi === 'pindah' ? `${url.split('?')[0]}?pindah=1` : url;
    router.push(tujuan as never);
  };
  buka(Notifications.getLastNotificationResponse());
  const sub = Notifications.addNotificationResponseReceivedListener(buka);
  return () => sub.remove();
}
