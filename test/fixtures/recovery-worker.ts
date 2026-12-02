import 'reflect-metadata';
import assert from 'node:assert/strict';
import { Global, Module } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { AppModule, p2Config } from '../../src/app.module';
import type { Settings } from '../../src/config/settings';
import { AFTER_CONFIRMED_PERSIST, type AfterConfirmedPersist } from '../../src/messaging/financial-pipeline';

interface StartWorker {
  settings: Settings;
  blockTarget: boolean;
}

function send(message: object): Promise<void> {
  return new Promise((resolve, reject) => {
    assert.ok(process.send);
    process.send(message, (error: Error | null) => error ? reject(error) : resolve());
  });
}

process.once('message', async ({ settings, blockTarget }: StartWorker) => {
  const barrier: AfterConfirmedPersist = async position => {
    if (position.offset !== '1') return;
    await send({ phase: 'target', position });
    if (blockTarget) await new Promise<void>(() => {});
  };

  try {
    @Global()
    @Module({
      providers: [{ provide: AFTER_CONFIRMED_PERSIST, useValue: barrier }],
      exports: [AFTER_CONFIRMED_PERSIST],
    })
    class RecoveryBarrierModule {}

    const module = await Test.createTestingModule({ imports: [AppModule, RecoveryBarrierModule] })
      .overrideProvider(p2Config.KEY).useValue(settings).compile();
    const app = module.createNestApplication();
    app.enableShutdownHooks();
    await app.listen(0, settings.host);
    await send({ phase: 'listening', url: await app.getUrl() });
  } catch (error) {
    console.error(error);
    process.exitCode = 1;
    process.disconnect?.();
  }
});
