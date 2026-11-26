/** Jejak hasil: lima cap tinta dari Terdaftar sampai Terbit di HP (T4). */
export type LangkahJejak = { kunci: string; label: string; waktu: string | null; ket: string | null };

const jamWib = (iso: string) =>
  new Intl.DateTimeFormat('id-ID', { timeZone: 'Asia/Jakarta', hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date(iso)).replace(':', '.');
const tglPendek = (iso: string) => new Intl.DateTimeFormat('id-ID', { timeZone: 'Asia/Jakarta', day: 'numeric', month: 'short' }).format(new Date(iso));

/**
 * `hariIni` (YYYY-MM-DD) menentukan apakah waktu ditulis sebagai jam saja atau tanggal.
 * `baru` berisi kunci langkah yang baru saja tercap (animasi cap mendarat).
 */
export function Jejak({ langkah, hariIni, baru = [], ringkas = false }: { langkah: LangkahJejak[]; hariIni: string; baru?: string[]; ringkas?: boolean }) {
  const berikut = langkah.findIndex((l) => !l.waktu);
  const tampilWaktu = (w: string) => {
    const tgl = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta' }).format(new Date(w));
    return tgl === hariIni ? jamWib(w) : `${tglPendek(w)} ${jamWib(w)}`;
  };
  return (
    <ol className="jejak m-0 list-none p-0" aria-label="Jejak hasil pemeriksaan">
      {langkah.map((l, i) => {
        const kelas = l.waktu ? 'ok' : i === berikut ? 'tunggu' : '';
        return (
          <li key={l.kunci} className={`cap-j ${kelas} ${baru.includes(l.kunci) ? 'baru' : ''}`}>
            <span className="s" aria-hidden="true">
              {i + 1}
            </span>
            <div>
              <b>{l.label}</b>
              {!ringkas && l.ket && <small>{l.ket}</small>}
            </div>
            <span className="w">
              {l.waktu ? tampilWaktu(l.waktu) : i === berikut ? 'menunggu' : ''}
              <span className="sr-only">{l.waktu ? ', sudah' : ', belum'}</span>
            </span>
          </li>
        );
      })}
    </ol>
  );
}

/** Lima titik ringkas untuk daftar hasil. */
export function JejakMini({ tahap }: { tahap: number }) {
  return (
    <span className="jejak-mini" role="img" aria-label={`Tahap ${tahap} dari 5`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <i key={n} className={n <= tahap ? 'ok' : ''} />
      ))}
    </span>
  );
}
