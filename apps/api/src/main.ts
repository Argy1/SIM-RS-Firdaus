import 'dotenv/config';
import 'reflect-metadata';
import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { APP } from '@firdaus/shared';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  const port = Number(process.env.PORT ?? 4000);
  const origins = (process.env.CORS_ORIGINS ?? '')
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);

  app.setGlobalPrefix('api');
  app.enableCors({ origin: origins.length ? origins : true, credentials: true });
  app.enableShutdownHooks();

  const dokumen = new DocumentBuilder()
    .setTitle(`${APP.nama} API`)
    .setDescription('API pendaftaran online Firdaus Hospital (prototipe, MODE DEMO).')
    .setVersion(APP.versi)
    .addBearerAuth()
    .build();
  SwaggerModule.setup('docs', app, SwaggerModule.createDocument(app, dokumen));

  await app.listen(port);
  Logger.log(
    `API berjalan di http://localhost:${port}/api — dokumentasi: http://localhost:${port}/docs`,
    'Bootstrap',
  );
}

void bootstrap();
