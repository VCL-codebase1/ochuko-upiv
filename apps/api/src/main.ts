import 'reflect-metadata';
import { existsSync } from 'node:fs';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { AppModule } from './app.module';
import { CONFIG, type Config } from './config/config';
import { Database } from './database/database.module';
import { setUpHttp } from './setup';

async function bootstrap(): Promise<void> {
  if (existsSync('.env')) process.loadEnvFile('.env');
  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    logger: ['error'],
    abortOnError: false,
  });
  try {
    const config = app.get<Config>(CONFIG);
    setUpHttp(app);
    await app.get(Database).assertReady();
    app.enableShutdownHooks();
    await app.listen(config.PORT, '0.0.0.0');
    console.log(JSON.stringify({ event: 'api_started', port: config.PORT }));
  } catch (error) {
    await app.close();
    throw error;
  }
}

void bootstrap().catch(() => {
  console.error(
    JSON.stringify({
      event: 'api_start_failed',
      checks: ['configuration', 'database', 'port'],
    }),
  );
  process.exitCode = 1;
});
