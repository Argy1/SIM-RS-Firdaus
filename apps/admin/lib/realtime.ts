'use client';

/**
 * Langganan kanal realtime (Socket.IO /realtime). Server hanya mengirim sinyal
 * "ada perubahan" + ringkasan; halaman memuat ulang datanya lewat REST.
 */
import { useEffect, useRef, useState } from 'react';
import { io, type Socket } from 'socket.io-client';
import { DASAR_API } from './api';

let soket: Socket | null = null;
function ambilSoket() {
  soket ??= io(DASAR_API.replace(/\/api\/?$/, '') + '/realtime', { transports: ['websocket'], reconnectionDelayMax: 4000 });
  return soket;
}

export type PeristiwaAntrean = {
  sesiId: string;
  poliKode: string;
  kodeBooking: string;
  status: string;
  panggil: { nomor: string; poli: string; ruang: string; dokter: string } | null;
};

/** Gabung ke ruang-ruang tertentu; `onAntrean` dipanggil tiap ada perubahan antrean. Mengembalikan status koneksi. */
export function useRealtime(ruang: string[], onAntrean: (d: PeristiwaAntrean) => void, peristiwa: string[] = ['antrean']) {
  const [terhubung, setTerhubung] = useState(false);
  const handler = useRef(onAntrean);
  handler.current = onAntrean;
  const kunci = ruang.join('|');
  const kunciPeristiwa = peristiwa.join('|');

  useEffect(() => {
    if (!kunci) return;
    const s = ambilSoket();
    const daftar = kunci.split('|');
    const gabung = () => {
      setTerhubung(true);
      s.emit('gabung', daftar);
    };
    const putus = () => setTerhubung(false);
    const terima = (d: PeristiwaAntrean) => handler.current(d);
    if (s.connected) gabung();
    s.on('connect', gabung);
    s.on('disconnect', putus);
    const nama = kunciPeristiwa.split('|');
    nama.forEach((n) => s.on(n, terima));
    return () => {
      s.off('connect', gabung);
      s.off('disconnect', putus);
      nama.forEach((n) => s.off(n, terima));
    };
  }, [kunci, kunciPeristiwa]);

  return terhubung;
}
