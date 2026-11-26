/** P10 + P11 · Cara bayar; untuk BPJS: cek kepesertaan lalu pilih rujukan / surat kontrol. */
import { router } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { View } from 'react-native';
import { Ikon } from '@/components/ikon';
import { Field } from '@/components/field';
import { Layar } from '@/components/kerangka';
import { PenandaLangkah } from '@/components/langkah';
import { Lembar } from '@/components/lembar';
import { Baris, Butir, Daftar, Karcis, Kop, Memuat, Pesan, Potongan, Sobek, SubJudul, Teks, Tombol, Galat } from '@/components/ui';
import { api, pesanGalat } from '@/lib/api';
import { aturDraf, useDraf } from '@/lib/draf';
import { tanggalPanjang } from '@/lib/format';
import { useMuat } from '@/lib/muat';
import { FONT, useWarna } from '@/lib/tema';
import type { InfoBpjs, Penjamin, Rujukan } from '@/lib/tipe';

function IkonTeks({ teks, pilih }: { teks: string; pilih?: boolean }) {
  const w = useWarna();
  return (
    <View style={{ width: 40, height: 40, borderRadius: 12, backgroundColor: pilih ? w.wadah : w.tipis, alignItems: 'center', justifyContent: 'center' }}>
      <Teks w={800} s={12} c="primer" style={{ fontFamily: FONT[800] }}>
        {teks}
      </Teks>
    </View>
  );
}

export default function LangkahPenjamin() {
  const w = useWarna();
  const d = useDraf();
  const m = useMuat(() => api<Penjamin[]>('/penjamin', { publik: true }), []);
  const [bpjs, setBpjs] = useState<InfoBpjs | null>(null);
  const [memuatBpjs, setMemuatBpjs] = useState(false);
  const [galat, setGalat] = useState<string | null>(null);
  const [pilihAsuransi, setPilihAsuransi] = useState(false);
  const jenis = d.penjamin?.jenis;

  const muatBpjs = useCallback(async () => {
    if (!d.pasien) return;
    setMemuatBpjs(true);
    setGalat(null);
    try {
      setBpjs(await api<InfoBpjs>(`/akun/pasien/${d.pasien.id}/bpjs`));
    } catch (e) {
      setGalat(pesanGalat(e, 'Gagal mengecek BPJS.'));
    } finally {
      setMemuatBpjs(false);
    }
  }, [d.pasien]);

  useEffect(() => {
    if (jenis === 'BPJS' && !bpjs) void muatBpjs();
  }, [jenis, bpjs, muatBpjs]);

  if (!m.data) return <Layar judul="Cara bayar">{m.galat ? <Galat pesan={m.galat} ulang={m.segarkan} /> : <Memuat />}</Layar>;

  const umum = m.data.find((p) => p.kode === 'UMUM')!;
  const bpjsP = m.data.find((p) => p.kode === 'BPJS')!;
  const asuransi = m.data.filter((p) => p.jenis === 'ASURANSI' || p.jenis === 'PERUSAHAAN');
  const punyaBpjs = Boolean(d.pasien?.noBpjs);
  const rujukanCocok = (r: Rujukan) => r.poliTujuan === d.poli?.kode || (r.poliTujuan === 'OG' && d.poli?.kode === 'OS');
  const alasanRujukan = (r: Rujukan) => (!rujukanCocok(r) ? `Untuk Poli ${r.namaPoliTujuan}` : !r.masihBerlaku ? `Berakhir ${tanggalPanjang(r.berlakuSampai)}` : null);
  const tidakAktif = bpjs?.peserta && bpjs.peserta.status !== 'AKTIF';
  const bisaLanjut = jenis === 'UMUM' || jenis === 'ASURANSI' || jenis === 'PERUSAHAAN' || (jenis === 'BPJS' && !tidakAktif && !!d.rujukan && !alasanRujukan(d.rujukan));
  const pilih = (p: Penjamin) => aturDraf({ penjamin: p, rujukan: undefined, sesi: undefined });

  return (
    <Layar
      judul="Cara bayar"
      bawah={
        tidakAktif ? undefined : (
          <Tombol nonaktif={!bisaLanjut} onPress={() => router.push('/daftar/jadwal')}>
            Lanjut pilih jadwal
          </Tombol>
        )
      }
    >
      <PenandaLangkah ke="penjamin" draf={d} />
      <Daftar>
        <Butir
          kiri={<IkonTeks teks="Rp" pilih={jenis === 'UMUM'} />}
          judul="Umum (bayar sendiri)"
          sub="Bayar di kasir setelah diperiksa"
          kanan={jenis === 'UMUM' ? <Ikon nama="centang" warna={w.primer} /> : <View />}
          onPress={() => pilih(umum)}
        />
        <Butir
          kiri={<IkonTeks teks="JKN" pilih={jenis === 'BPJS'} />}
          judul="BPJS Kesehatan"
          sub={punyaBpjs ? 'Wajib rujukan Faskes 1 atau surat kontrol' : 'Nomor BPJS pasien belum tercatat'}
          kanan={jenis === 'BPJS' ? <Ikon nama="centang" warna={w.primer} /> : <View />}
          onPress={punyaBpjs ? () => pilih(bpjsP) : undefined}
        />
        <Butir
          kiri={<IkonTeks teks="ASR" pilih={jenis === 'ASURANSI' || jenis === 'PERUSAHAAN'} />}
          judul="Asuransi atau perusahaan rekanan"
          sub={jenis === 'ASURANSI' || jenis === 'PERUSAHAAN' ? d.penjamin!.nama : `Pilih dari ${asuransi.length} rekanan`}
          onPress={() => setPilihAsuransi(true)}
          akhir
        />
      </Daftar>

      {(jenis === 'ASURANSI' || jenis === 'PERUSAHAAN') && (
        <Field label="Nomor polis / kartu peserta" value={d.noPolis ?? ''} onChangeText={(v) => aturDraf({ noPolis: v })} bantu="Boleh dikosongkan; kartu asli diperiksa di loket" />
      )}

      {jenis === 'BPJS' &&
        (memuatBpjs ? (
          <Memuat teks="Mengecek kepesertaan BPJS…" />
        ) : (
          bpjs?.peserta && (
            <>
              <Karcis>
                <Kop>Hasil cek BPJS Kesehatan</Kop>
                <Sobek />
                <Baris label="Peserta" nilai={bpjs.peserta.nama} />
                <Baris label="No. kartu" nilai={`${bpjs.peserta.noKartu.slice(0, 4)} •••• ${bpjs.peserta.noKartu.slice(-4)}`} num />
                <Baris label="Faskes 1" nilai={bpjs.peserta.faskesTk1} />
                <Baris label="Status" nilai={bpjs.peserta.status === 'AKTIF' ? `Aktif · kelas ${bpjs.peserta.kelas}` : 'TIDAK AKTIF'} warnaNilai={bpjs.peserta.status === 'AKTIF' ? 'tinta' : 'merah'} />
                {bpjs.peserta.keteranganStatus && <Baris label="Keterangan" nilai={bpjs.peserta.keteranganStatus} />}
              </Karcis>
              {tidakAktif ? (
                <View style={{ gap: 10 }}>
                  <Teks w={800} s={22} c="judul">
                    Anda tetap bisa berobat
                  </Teks>
                  <Teks s={16} c="tinta2">
                    Daftar sebagai pasien umum, atau aktifkan kembali BPJS lewat aplikasi Mobile JKN lalu daftar ulang.
                  </Teks>
                  <Tombol
                    onPress={() => {
                      pilih(umum);
                      router.push('/daftar/jadwal');
                    }}
                  >
                    Daftar sebagai pasien umum
                  </Tombol>
                </View>
              ) : (
                <>
                  <SubJudul>Pilih rujukan atau surat kontrol</SubJudul>
                  {bpjs.rujukan.length === 0 && <Pesan>{`Belum ada rujukan. Minta rujukan ke ${bpjs.peserta.faskesTk1}.`}</Pesan>}
                  {bpjs.rujukan.map((r) => {
                    const alasan = alasanRujukan(r);
                    const dipilih = d.rujukan?.noRujukan === r.noRujukan;
                    return (
                      <Potongan key={r.noRujukan} pilih={dipilih} penuh={!!alasan} onPress={alasan ? undefined : () => aturDraf({ rujukan: r, sesi: undefined })} label={`${r.namaPoliTujuan}, ${alasan ?? 'bisa dipilih'}`}>
                        <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8 }}>
                          <Teks w={800} s={15} c={alasan ? 'tinta3' : 'judul'} style={{ flex: 1 }}>
                            {r.jenis === 'SURAT_KONTROL' ? 'Surat kontrol' : 'Rujukan Faskes 1'} · Poli {r.namaPoliTujuan}
                          </Teks>
                          <Teks w={800} s={14} num c={alasan ? 'tinta3' : 'tinta'}>
                            …{r.noRujukan.slice(-6)}
                          </Teks>
                        </View>
                        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginTop: 6 }}>
                          <Teks s={13} c={alasan ? 'tinta3' : 'tinta2'} style={{ flex: 1 }}>
                            {alasan ?? (r.jenis === 'SURAT_KONTROL' ? `Kontrol ${tanggalPanjang(r.tglRencana!)}` : `${r.diagnosa} · berlaku s.d. ${tanggalPanjang(r.berlakuSampai)}`)}
                          </Teks>
                          {dipilih && <Teks w={800} s={12} c="primer">Dipilih</Teks>}
                        </View>
                      </Potongan>
                    );
                  })}
                </>
              )}
            </>
          )
        ))}
      {galat && <Galat pesan={galat} ulang={muatBpjs} />}

      <Lembar buka={pilihAsuransi} tutup={() => setPilihAsuransi(false)} judul="Asuransi & rekanan">
        {asuransi.map((a, i) => (
          <Butir
            key={a.kode}
            ikon="kartu"
            judul={a.nama}
            sub={a.jenis === 'PERUSAHAAN' ? 'Perusahaan rekanan' : 'Asuransi'}
            kanan={d.penjamin?.kode === a.kode ? <Ikon nama="centang" warna={w.primer} /> : <View />}
            onPress={() => {
              pilih(a);
              setPilihAsuransi(false);
            }}
            akhir={i === asuransi.length - 1}
          />
        ))}
      </Lembar>
    </Layar>
  );
}
