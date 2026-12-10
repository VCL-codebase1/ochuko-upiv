import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { Test } from '@nestjs/testing';
import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import { parse } from 'yaml';
import { AppModule } from '../src/app.module';
import { CONFIG, readConfig } from '../src/config/config';
import { setUpHttp } from '../src/setup';

let app: NestExpressApplication;

async function start(environment: 'development' | 'production') {
  const module = await Test.createTestingModule({ imports: [AppModule] })
    .overrideProvider(CONFIG)
    .useValue(
      readConfig({
        NODE_ENV: environment,
        DATABASE_URL: 'postgres://ochuko_app@localhost/unused',
      }),
    )
    .compile();
  app = module.createNestApplication<NestExpressApplication>({ logger: false });
  setUpHttp(app);
  await app.init();
  return request(app.getHttpServer());
}

afterEach(async () => {
  await app?.close();
});

it('serves the maintained contract with a same-origin server for Try it out', async () => {
  const server = await start('development');
  const contract = parse(
    readFileSync(resolve('../../contracts/openapi/openapi.yaml'), 'utf8'),
    { maxAliasCount: 1000 },
  );
  const response = await server.get('/docs/openapi.json').expect(200);
  expect(response.body.openapi).toBe(contract.openapi);
  expect(response.body.paths).toEqual(contract.paths);
  expect(response.body.components).toEqual(contract.components);
  expect(response.body.servers).toEqual([
    { url: '/', description: 'This local API server' },
  ]);
  expect(response.headers['cache-control']).toBe('no-store');

  await server.get('/docs').expect(301);
  const html = await server
    .get('/docs/')
    .expect(200)
    .expect('Content-Type', /html/);
  expect(html.text).toContain('Ochuko API documentation');
  expect(html.headers['content-security-policy']).not.toContain(
    'upgrade-insecure-requests',
  );
  expect(html.headers['content-security-policy']).toContain(
    "script-src 'self'",
  );

  const init = await server.get('/docs/swagger-ui-init.js').expect(200);
  expect(init.text).toContain('/docs/openapi.json');
  expect(init.text).toContain('"validatorUrl": null');
  await server
    .get('/docs/swagger-ui-bundle.js')
    .expect(200)
    .expect('Content-Type', /javascript/);
  await server
    .get('/docs/swagger-ui.css')
    .expect(200)
    .expect('Content-Type', /css/);
  const api = await server.get('/v1/public/verify/docs-fixture').expect(503);
  expect(api.body.code).toBe('verification_unavailable');
  expect(api.headers['content-security-policy']).toContain(
    'upgrade-insecure-requests',
  );
});

it('keeps development documentation routes disabled in production', async () => {
  const server = await start('production');
  for (const path of [
    '/docs',
    '/docs/',
    '/docs/openapi.json',
    '/docs/swagger-ui-init.js',
  ]) {
    await server.get(path).expect(404);
  }
});
