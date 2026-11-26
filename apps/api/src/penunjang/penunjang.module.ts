import { Module } from '@nestjs/common';
import { AkunModule } from '../akun/akun.module';
import { BookingModule } from '../booking/booking.module';
import { BerkasController, PenunjangController, UnitPenunjangController } from './penunjang.controller';
import { PenunjangJob } from './penunjang.job';
import { PenunjangService } from './penunjang.service';
import { UnitPenunjangService } from './unit.service';

@Module({
  imports: [AkunModule, BookingModule],
  controllers: [PenunjangController, BerkasController, UnitPenunjangController],
  providers: [PenunjangService, UnitPenunjangService, PenunjangJob],
})
export class PenunjangModule {}
