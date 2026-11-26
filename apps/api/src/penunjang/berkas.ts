/**
 * Penyimpanan berkas (PDF hasil, foto pengantar) di disk lokal `apps/api/uploads/`
 * dan tautan unduh bertanda tangan (HMAC) yang berlaku singkat, karena PDF dibuka
 * di tab baru yang tidak membawa header Authorization.
 */
import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

export const AKAR_BERKAS = path.resolve(__dirname, '..', '..', 'uploads');

export async function simpanBerkas(folder: 'hasil' | 'pengantar', namaAsli: string, isi: Buffer) {
  const dir = path.join(AKAR_BERKAS, folder);
  await mkdir(dir, { recursive: true });
  const ekstensi = path.extname(namaAsli).toLowerCase().replace(/[^.a-z0-9]/g, '') || '.bin';
  const nama = `${Date.now()}-${randomBytes(6).toString('hex')}${ekstensi}`;
  await writeFile(path.join(dir, nama), isi);
  return `${folder}/${nama}`;
}

export function bacaBerkas(lokasi: string) {
  const penuh = path.resolve(AKAR_BERKAS, lokasi);
  if (!penuh.startsWith(AKAR_BERKAS + path.sep)) throw new Error('Lokasi berkas tidak valid');
  return readFile(penuh);
}

const rahasia = () => process.env.JWT_ACCESS_SECRET ?? 'rahasia-pengembangan';

/** Token tautan: `<berlakuSampai>.<tanda tangan>` untuk satu id hasil. */
export function tandaiTautan(id: string, menit = 10) {
  const sampai = Date.now() + menit * 60_000;
  const tanda = createHmac('sha256', rahasia()).update(`${id}.${sampai}`).digest('base64url');
  return `${sampai}.${tanda}`;
}

export function cekTautan(id: string, token: string) {
  const [sampaiTeks, tanda] = token.split('.');
  const sampai = Number(sampaiTeks);
  if (!sampai || !tanda || sampai < Date.now()) return false;
  const harap = createHmac('sha256', rahasia()).update(`${id}.${sampai}`).digest();
  const dapat = Buffer.from(tanda, 'base64url');
  return dapat.length === harap.length && timingSafeEqual(dapat, harap);
}

/**
 * PDF satu halaman sederhana (Helvetica) untuk hasil "dari SIMRS lab / PACS" di mode simulasi.
 * Ditulis tangan agar tidak menambah dependensi; teks dibatasi ke ASCII.
 */
export function buatPdfSederhana(judul: string, baris: string[]) {
  const ascii = (t: string) =>
    t
      .replace(/[–—]/g, '-')
      .replace(/[≤]/g, '<=')
      .replace(/[≥]/g, '>=')
      .replace(/[·•]/g, '-')
      .replace(/[^\x20-\x7E]/g, '')
      .replace(/[\\()]/g, (c) => `\\${c}`);
  const isi: string[] = ['BT', '/F2 9 Tf', '56 800 Td', '(FIRDAUS HOSPITAL - Jl. Kebon Bawang, Tanjung Priok, Jakarta Utara) Tj', 'ET'];
  isi.push('BT', '/F2 16 Tf', '56 770 Td', `(${ascii(judul)}) Tj`, 'ET');
  isi.push('0.7 G', '56 758 m 539 758 l S');
  let y = 736;
  for (const b of baris.slice(0, 48)) {
    isi.push('BT', '/F1 11 Tf', `56 ${y} Td`, `(${ascii(b)}) Tj`, 'ET');
    y -= 15;
  }
  isi.push('BT', '/F1 8 Tf', '56 40 Td', '(Dokumen simulasi untuk prototipe Firdaus Care. Bukan hasil pemeriksaan sungguhan.) Tj', 'ET');
  const aliran = isi.join('\n');
  const objek = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R /F2 5 0 R >> >> /Contents 6 0 R >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>',
    `<< /Length ${Buffer.byteLength(aliran, 'latin1')} >>\nstream\n${aliran}\nendstream`,
  ];
  let pdf = '%PDF-1.4\n';
  const offset: number[] = [];
  objek.forEach((o, i) => {
    offset.push(Buffer.byteLength(pdf, 'latin1'));
    pdf += `${i + 1} 0 obj\n${o}\nendobj\n`;
  });
  const xref = Buffer.byteLength(pdf, 'latin1');
  pdf += `xref\n0 ${objek.length + 1}\n0000000000 65535 f \n`;
  pdf += offset.map((o) => `${String(o).padStart(10, '0')} 00000 n \n`).join('');
  pdf += `trailer\n<< /Size ${objek.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return Buffer.from(pdf, 'latin1');
}
