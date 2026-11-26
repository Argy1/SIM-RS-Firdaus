import { Module } from '@nestjs/common';
import { AkunModule } from '../akun/akun.module';
import { JadwalModule } from '../jadwal/jadwal.module';
import { BookingController } from './booking.controller';
import { BookingJob } from './booking.job';
import { BookingService } from './booking.service';
import { StatusService } from './status.service';

@Module({
  imports: [AkunModule, JadwalModule],
  controllers: [BookingController],
  providers: [BookingService, StatusService, BookingJob],
  exports: [BookingService, StatusService],
})
export class BookingModule {}
