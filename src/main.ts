import 'reflect-metadata';
import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { SETTINGS, type Settings } from './config/settings';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(AppModule, { abortOnError: false });
  try {
    const { host, port } = app.get<Settings>(SETTINGS);
    app.enableShutdownHooks();
    await app.listen(port, host);
  } catch (error) {
    await app.close();
    throw error;
  }
}

void bootstrap().catch((error: unknown) => {
  Logger.error(error instanceof Error ? error.name + ': ' + error.message : 'Startup failed', 'Bootstrap');
  process.exitCode = 1;
});
