import createClient from 'openapi-fetch';
import type { paths } from './generated';

export type { components, operations } from './generated';

export function createOchukoClient(baseUrl: string, fetcher?: typeof fetch) {
  return createClient<paths>({ baseUrl, fetch: fetcher });
}
