import { Global, Module, type Provider, ServiceUnavailableException, type Type } from '@nestjs/common';
import { modeAdapter } from '../config/integrasi';
import { ANTREAN_BPJS, NOTIFIKASI, PAYMENT, SATUSEHAT, SIMRS, VCLAIM } from './kontrak';
import { PencatatIntegrasi } from './pencatat.service';
import {
  AntreanBpjsSimulasi,
  NotifikasiSimulasi,
  PaymentSimulasi,
  SatusehatSimulasi,
  SimrsSimulasi,
  VclaimSimulasi,
} from './simulasi';
import { IntegrasiController } from './integrasi.controller';
import { KirimUlangService } from './kirim-ulang.service';
import { PencatatTugas } from './tugas.service';

/**
 * Adapter "asli" belum ada di prototipe. Bila .env diset "asli", setiap panggilan
 * gagal dengan pesan jelas — bukan diam-diam memakai simulasi.
 */
function belumTersedia(nama: string): unknown {
  return new Proxy(
    {},
    {
      get: () => () => {
        throw new ServiceUnavailableException(`Integrasi asli ${nama} belum dikonfigurasi. Ubah .env ke "simulasi".`);
      },
    },
  );
}

function adapter(token: symbol, kunciEnv: string, nama: string, simulasi: Type): Provider {
  return {
    provide: token,
    inject: [simulasi],
    useFactory: (sim: unknown) => (modeAdapter(kunciEnv) === 'asli' ? belumTersedia(nama) : sim),
  };
}

const SIMULASI = [SimrsSimulasi, VclaimSimulasi, AntreanBpjsSimulasi, SatusehatSimulasi, PaymentSimulasi, NotifikasiSimulasi];
const TOKEN = [SIMRS, VCLAIM, ANTREAN_BPJS, SATUSEHAT, PAYMENT, NOTIFIKASI];

@Global()
@Module({
  controllers: [IntegrasiController],
  providers: [
    PencatatIntegrasi,
    PencatatTugas,
    KirimUlangService,
    ...SIMULASI,
    adapter(SIMRS, 'SIMRS_ADAPTER', 'SIMRS', SimrsSimulasi),
    adapter(VCLAIM, 'VCLAIM_ADAPTER', 'BPJS VClaim', VclaimSimulasi),
    adapter(ANTREAN_BPJS, 'ANTREAN_BPJS_ADAPTER', 'Antrean BPJS', AntreanBpjsSimulasi),
    adapter(SATUSEHAT, 'SATUSEHAT_ADAPTER', 'SATUSEHAT', SatusehatSimulasi),
    adapter(PAYMENT, 'PAYMENT_ADAPTER', 'Payment gateway', PaymentSimulasi),
    adapter(NOTIFIKASI, 'NOTIFIKASI_ADAPTER', 'WhatsApp & push', NotifikasiSimulasi),
  ],
  exports: [...TOKEN, PencatatIntegrasi, PencatatTugas, KirimUlangService],
})
export class IntegrasiModule {}
