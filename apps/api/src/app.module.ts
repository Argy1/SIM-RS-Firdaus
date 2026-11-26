import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_FILTER } from '@nestjs/core';
import { ScheduleModule } from '@nestjs/schedule';
import { PrismaModule } from './prisma/prisma.module';
import { CommonModule } from './common/common.module';
import { FilterGalat } from './common/filter-galat';
import { IntegrasiModule } from './integrasi/integrasi.module';
import { NotifikasiModule } from './notifikasi/notifikasi.module';
import { AuthModule } from './auth/auth.module';
import { KesehatanModule } from './kesehatan/kesehatan.module';
import { MasterModule } from './master/master.module';
import { AkunModule } from './akun/akun.module';
import { JadwalModule } from './jadwal/jadwal.module';
import { BookingModule } from './booking/booking.module';
import { RealtimeModule } from './realtime/realtime.module';
import { AdminModule } from './admin/admin.module';
import { PenunjangModule } from './penunjang/penunjang.module';
import { PengingatModule } from './pengingat/pengingat.module';
import { LaporanModule } from './laporan/laporan.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    // Job terjadwal bisa dimatikan (mis. saat uji otomatis) dengan JOB_AKTIF=false.
    ...(process.env.JOB_AKTIF === 'false' ? [] : [ScheduleModule.forRoot()]),
    PrismaModule,
    CommonModule,
    IntegrasiModule,
    NotifikasiModule,
    AuthModule,
    KesehatanModule,
    MasterModule,
    AkunModule,
    JadwalModule,
    BookingModule,
    RealtimeModule,
    AdminModule,
    PenunjangModule,
    PengingatModule,
    LaporanModule,
  ],
  providers: [{ provide: APP_FILTER, useClass: FilterGalat }],
})
export class AppModule {}
