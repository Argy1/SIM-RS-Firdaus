/**
 * Memuat data dari API dengan status memuat, galat, dan muat ulang.
 * `saatFokus`: dimuat ulang setiap layar kembali tampil (mis. kembali dari karcis).
 */
import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { pesanGalat } from './api';

export function useMuat<T>(ambil: () => Promise<T>, deps: unknown[] = [], opsi: { saatFokus?: boolean } = {}) {
  const [data, setData] = useState<T | null>(null);
  const [galat, setGalat] = useState<string | null>(null);
  const [memuatUlang, setMemuatUlang] = useState(false);
  const fn = useRef(ambil);
  fn.current = ambil;
  const sudahPasang = useRef(false);
  const nomor = useRef(0);

  const muat = useCallback(async (tarik = false) => {
    const ke = ++nomor.current;
    if (tarik) setMemuatUlang(true);
    try {
      const hasil = await fn.current();
      if (ke === nomor.current) {
        setData(hasil);
        setGalat(null);
      }
    } catch (e) {
      if (ke === nomor.current) setGalat(pesanGalat(e));
    } finally {
      if (ke === nomor.current) setMemuatUlang(false);
    }
  }, []);

  // Muat awal, dan muat ulang saat deps berubah (mis. ganti tab Aktif/Riwayat).
  useEffect(() => {
    if (!opsi.saatFokus) {
      muat();
      return;
    }
    if (sudahPasang.current) {
      setData(null);
      muat();
    }
    sudahPasang.current = true;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  useFocusEffect(
    useCallback(() => {
      if (opsi.saatFokus) muat();
    }, [muat, opsi.saatFokus]),
  );

  return { data, setData, galat, memuat: data === null && !galat, memuatUlang, muatUlang: () => muat(true), segarkan: () => muat() };
}
