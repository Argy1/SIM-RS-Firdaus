import { Module } from '@nestjs/common';
import { JadwalController } from './jadwal.controller';
import { JadwalJob } from './jadwal.job';
import { JadwalService } from './jadwal.service';

@Module({
  controllers: [JadwalController],
  providers: [JadwalService, JadwalJob],
  exports: [JadwalService],
})
export class JadwalModule {}
