import { Body, HttpStatus, PipeTransform, Query } from '@nestjs/common';
import { ApiBody, ApiQuery } from '@nestjs/swagger';
import { z, type ZodObject, type ZodType } from 'zod';
import { GalatBisnis } from './galat';

/** Validasi & ubah bentuk input dengan skema Zod dari @firdaus/shared. */
export class PipaZod implements PipeTransform {
  constructor(private readonly skema: ZodType) {}

  transform(nilai: unknown) {
    const hasil = this.skema.safeParse(nilai ?? {});
    if (hasil.success) return hasil.data;
    const kolom = Object.fromEntries(hasil.error.issues.map((i) => [i.path.join('.') || '_', i.message]));
    throw new GalatBisnis(
      'VALIDASI',
      hasil.error.issues[0]?.message ?? 'Isian tidak valid.',
      HttpStatus.BAD_REQUEST,
      { kolom },
    );
  }
}

function skemaJson(skema: ZodType) {
  return z.toJSONSchema(skema, { io: 'input', unrepresentable: 'any' }) as Record<string, unknown>;
}

/** @Body yang divalidasi Zod sekaligus terdokumentasi di Swagger. */
export function BodyZod(skema: ZodType): ParameterDecorator {
  return (target, kunci, indeks) => {
    Body(new PipaZod(skema))(target, kunci, indeks);
    if (kunci === undefined) return;
    const desc = Object.getOwnPropertyDescriptor(target, kunci)!;
    ApiBody({ schema: skemaJson(skema) })(target, kunci, desc);
  };
}

/** @Query yang divalidasi Zod; setiap properti skema muncul di Swagger. */
export function QueryZod(skema: ZodObject): ParameterDecorator {
  return (target, kunci, indeks) => {
    Query(new PipaZod(skema))(target, kunci, indeks);
    if (kunci === undefined) return;
    const desc = Object.getOwnPropertyDescriptor(target, kunci)!;
    for (const [nama, sub] of Object.entries(skema.shape)) {
      ApiQuery({ name: nama, required: !(sub as ZodType).safeParse(undefined).success, schema: skemaJson(sub as ZodType) })(
        target,
        kunci,
        desc,
      );
    }
  };
}
