import { Module } from '@nestjs/common';
import { BookingModule } from '../booking/booking.module';
import { JadwalModule } from '../jadwal/jadwal.module';
import { AntreanController, DisplayController, KioskController } from '../antrean/antrean.controller';
import { AntreanService } from '../antrean/antrean.service';
import { AdminController } from './admin.controller';
import { AdminService } from './admin.service';
import { BookingPetugasController } from './booking-petugas.controller';
import { BookingPetugasService } from './booking-petugas.service';

@Module({
  imports: [BookingModule, JadwalModule],
  controllers: [AdminController, BookingPetugasController, AntreanController, KioskController, DisplayController],
  providers: [AdminService, AntreanService, BookingPetugasService],
})
export class AdminModule {}
