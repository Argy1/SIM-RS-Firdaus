import { Global, Module } from '@nestjs/common';
import { PengaturanService } from './pengaturan.service';

@Global()
@Module({
  providers: [PengaturanService],
  exports: [PengaturanService],
})
export class CommonModule {}
