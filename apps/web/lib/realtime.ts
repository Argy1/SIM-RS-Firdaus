'use client';

/**
 * Sinyal realtime untuk karcis pasien: server mengirim "ada perubahan" ke ruang
 * booking:KODE (dipanggil, hasil divalidasi, jadwal HD dipindah), halaman memuat ulang lewat REST.
 */
import { useEffect, useRef } from 'react';
import { io, type Socket } from 'socket.io-client';
import { DASAR } from './api';

let soket: Socket | null = null;
const ambilSoket = () => (soket ??= io(DASAR.replace(/\/api\/?$/, '') + '/realtime', { transports: ['websocket'], reconnectionDelayMax: 5000 }));

export function useKarcisLive(kodeBooking: string | null, onUbah: () => void) {
  const handler = useRef(onUbah);
  handler.current = onUbah;
  useEffect(() => {
    if (!kodeBooking) return;
    const s = ambilSoket();
    const gabung = () => s.emit('gabung', [`booking:${kodeBooking}`]);
    const terima = (d: { kodeBooking?: string }) => {
      if (!d?.kodeBooking || d.kodeBooking === kodeBooking) handler.current();
    };
    if (s.connected) gabung();
    s.on('connect', gabung);
    s.on('antrean', terima);
    s.on('penunjang', terima);
    return () => {
      s.off('connect', gabung);
      s.off('antrean', terima);
      s.off('penunjang', terima);
    };
  }, [kodeBooking]);
}
