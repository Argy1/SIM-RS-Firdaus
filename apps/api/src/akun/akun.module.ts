import { Module } from '@nestjs/common';
import { AkunController } from './akun.controller';
import { AkunService } from './akun.service';

@Module({
  controllers: [AkunController],
  providers: [AkunService],
  exports: [AkunService],
})
export class AkunModule {}
