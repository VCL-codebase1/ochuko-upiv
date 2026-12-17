import { z } from 'zod';

const databaseUrl = z.url({ protocol: /^postgres(?:ql)?$/ });
const origin = z
  .url({ protocol: /^https?$/ })
  .refine((value) => new URL(value).origin === value);
const schema = z.object({
  NODE_ENV: z
    .enum(['development', 'test', 'production'])
    .default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  DATABASE_URL: databaseUrl,
  CORS_ORIGINS: z
    .string()
    .default('')
    .transform((value) =>
      value
        .split(',')
        .map((item) => item.trim())
        .filter(Boolean),
    )
    .pipe(z.array(origin)),
  TRUST_PROXY_HOPS: z
    .enum(['0', '1'])
    .default('0')
    .transform((value) => value === '1'),
  AUTH_ISSUER: z.string().min(1).optional(),
  AUTH_AUDIENCE: z.string().min(1).optional(),
  AUTH_ACCESS_PUBLIC_KEY_PEM: z.string().min(1).optional(),
});

export const CONFIG = Symbol('Config');
export type Config = z.infer<typeof schema>;

export function readConfig(env: NodeJS.ProcessEnv): Config {
  const result = schema.safeParse(env);
  if (!result.success) {
    throw new Error(
      `Invalid API configuration: ${result.error.issues.map((issue) => issue.path.join('.')).join(', ')}`,
    );
  }
  const auth = [
    result.data.AUTH_ISSUER,
    result.data.AUTH_AUDIENCE,
    result.data.AUTH_ACCESS_PUBLIC_KEY_PEM,
  ];
  if (auth.some(Boolean) && !auth.every(Boolean)) {
    throw new Error(
      'Invalid API configuration: AUTH_ISSUER, AUTH_AUDIENCE, AUTH_ACCESS_PUBLIC_KEY_PEM',
    );
  }
  if (
    result.data.NODE_ENV === 'production' &&
    new URL(result.data.DATABASE_URL).username !== 'ochuko_app'
  ) {
    throw new Error('Production API requires the ochuko_app database role');
  }
  return result.data;
}
