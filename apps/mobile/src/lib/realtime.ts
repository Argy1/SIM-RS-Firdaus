/**
 * Sinyal realtime (Socket.IO /realtime). Server hanya mengirim "ada perubahan";
 * layar memuat ulang lewat REST. Ruang yang dipakai aplikasi:
 *  - booking:KODE  karcis pasien (dipanggil, hasil divalidasi, jadwal dipindah)
 *  - akun:ID       notifikasi untuk akun ini (push saat aplikasi berjalan)
 */
import { useEffect, useRef } from 'react';
import { io, type Socket } from 'socket.io-client';
import { alamatRealtime } from './api';

let soket: Socket | null = null;
let alamatSoket = '';
const ruangAktif = new Map<string, number>();

export function ambilSoket() {
  const alamat = alamatRealtime();
  if (soket && alamatSoket !== alamat) {
    soket.disconnect();
    soket = null;
  }
  if (!soket) {
    alamatSoket = alamat;
    soket = io(alamat, { transports: ['websocket'], reconnectionDelayMax: 5000 });
    soket.on('connect', () => {
      if (ruangAktif.size) soket?.emit('gabung', [...ruangAktif.keys()]);
    });
  }
  return soket;
}

/** Gabung ke ruang selama komponen hidup (dihitung, jadi beberapa layar boleh berbagi ruang). */
export function gabungRuang(ruang: string) {
  const s = ambilSoket();
  ruangAktif.set(ruang, (ruangAktif.get(ruang) ?? 0) + 1);
  if (s.connected) s.emit('gabung', [ruang]);
  return () => {
    const n = (ruangAktif.get(ruang) ?? 1) - 1;
    if (n <= 0) ruangAktif.delete(ruang);
    else ruangAktif.set(ruang, n);
  };
}

export function useKarcisLive(kodeBooking: string | null | undefined, onUbah: () => void) {
  const handler = useRef(onUbah);
  handler.current = onUbah;
  useEffect(() => {
    if (!kodeBooking) return;
    const s = ambilSoket();
    const lepas = gabungRuang(`booking:${kodeBooking}`);
    const terima = (d: { kodeBooking?: string }) => {
      if (!d?.kodeBooking || d.kodeBooking === kodeBooking) handler.current();
    };
    s.on('antrean', terima);
    s.on('penunjang', terima);
    return () => {
      lepas();
      s.off('antrean', terima);
      s.off('penunjang', terima);
    };
  }, [kodeBooking]);
}
