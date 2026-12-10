import type { NestExpressApplication } from '@nestjs/platform-express';
import helmet from 'helmet';
import { CONFIG, type Config } from './config/config';
import { observeRequest, ProblemFilter } from './common/http';
import { setUpSwagger } from './infrastructure/swagger';

export function setUpHttp(app: NestExpressApplication): void {
  const config = app.get<Config>(CONFIG);
  if (config.TRUST_PROXY_HOPS) app.set('trust proxy', 1);
  app.disable('x-powered-by');
  app.use(observeRequest);
  app.use(helmet());
  app.useGlobalFilters(new ProblemFilter());
  if (config.NODE_ENV === 'development') setUpSwagger(app);
  if (config.CORS_ORIGINS.length) {
    app.enableCors({
      origin: config.CORS_ORIGINS,
      exposedHeaders: ['X-Correlation-Id', 'Retry-After'],
    });
  }
}
