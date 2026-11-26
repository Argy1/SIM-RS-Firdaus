import { Logger } from '@nestjs/common';
import {
  ConnectedSocket,
  MessageBody,
  OnGatewayInit,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import type { Server, Socket } from 'socket.io';

/**
 * Kanal realtime (Socket.IO, namespace /realtime). Klien bergabung ke "ruang":
 *  - "poli:PD"          papan antrean perawat Poli PD
 *  - "display:lantai-1" TV ruang tunggu lantai 1
 *  - "booking:FC-XXXX"  layar karcis pasien
 *  - "admin"            dashboard & loket
 * Data yang dikirim hanya sinyal "ada perubahan" + ringkasan; klien mengambil data
 * lengkap lewat REST sehingga hak akses tetap diperiksa di satu tempat.
 */
@WebSocketGateway({
  namespace: '/realtime',
  cors: { origin: true, credentials: true },
})
export class RealtimeGateway implements OnGatewayInit {
  private readonly log = new Logger('Realtime');
  @WebSocketServer() server: Server;

  afterInit() {
    this.log.log('Kanal realtime siap di /realtime');
  }

  @SubscribeMessage('gabung')
  gabung(@ConnectedSocket() klien: Socket, @MessageBody() ruang: string | string[]) {
    const daftar = (Array.isArray(ruang) ? ruang : [ruang]).filter((r) => typeof r === 'string' && /^[a-z]+:[A-Za-z0-9-]+$|^admin$/.test(r));
    daftar.forEach((r) => klien.join(r));
    return { bergabung: daftar };
  }

  siarkan(ruang: string[], peristiwa: string, data: unknown) {
    if (!this.server) return;
    this.server.to(ruang).emit(peristiwa, data);
  }
}
