'use client';

import { useEffect, useState } from 'react';
import QRCode from 'qrcode';

/** QR asli dari kode booking (dipindai kiosk saat check-in). */
export function KodeQr({ isi, ukuran = 112 }: { isi: string; ukuran?: number }) {
  const [src, setSrc] = useState('');
  useEffect(() => {
    QRCode.toString(isi, { type: 'svg', margin: 0, errorCorrectionLevel: 'M', color: { dark: '#111827', light: '#ffffff' } })
      .then((svg) => setSrc(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`))
      .catch(() => setSrc(''));
  }, [isi]);
  return (
    <div style={{ width: ukuran, height: ukuran }} className="flex-none bg-white">
      {src && <img src={src} alt={`Kode QR untuk ${isi}`} width={ukuran} height={ukuran} className="h-full w-full" />}
    </div>
  );
}
