import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { NestExpressApplication } from '@nestjs/platform-express';
import helmet from 'helmet';
import type { Express } from 'express';
import swaggerUi from 'swagger-ui-express';
import { parse } from 'yaml';

export function setUpSwagger(app: NestExpressApplication): void {
  const contract = parse(
    readFileSync(
      resolve(__dirname, '../../../../contracts/openapi/openapi.yaml'),
      'utf8',
    ),
    { maxAliasCount: 1000 },
  );
  const localContract = {
    ...contract,
    servers: [{ url: '/', description: 'This local API server' }],
  };
  const options = {
    customSiteTitle: 'Ochuko API documentation',
    swaggerOptions: {
      url: '/docs/openapi.json',
      validatorUrl: null,
      persistAuthorization: false,
    },
  };
  // Keep local HTTP assets and Try it out on the same origin.
  app.use(
    '/docs',
    helmet.contentSecurityPolicy({
      directives: { upgradeInsecureRequests: null },
    }),
  );
  const server: Express = app.getHttpAdapter().getInstance();
  server.get('/docs/openapi.json', (_request, response) => {
    response.json(localContract);
  });
  app.use(
    '/docs',
    swaggerUi.serveFiles(undefined, options),
    swaggerUi.setup(undefined, options),
  );
}
