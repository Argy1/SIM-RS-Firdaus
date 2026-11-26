import type { Metadata, Viewport } from 'next';
import localFont from 'next/font/local';
import { Penyedia } from '@/components/penyedia';
import './globals.css';

const manrope = localFont({
  src: [
    { path: './fonts/manrope-latin.woff2', weight: '200 800', style: 'normal' },
    { path: './fonts/manrope-latin-ext.woff2', weight: '200 800', style: 'normal' },
  ],
  variable: '--font-manrope',
  display: 'swap',
});

export const metadata: Metadata = {
  title: { default: 'Firdaus Care · Petugas', template: '%s · Firdaus Care Petugas' },
  description: 'Meja petugas Firdaus Care: antrean poli, loket admisi, jadwal, kiosk, dan display (prototipe, mode demo).',
};

export const viewport: Viewport = { themeColor: '#0F1F3D', width: 'device-width', initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id" className={manrope.variable}>
      <body>
        <Penyedia>{children}</Penyedia>
      </body>
    </html>
  );
}
