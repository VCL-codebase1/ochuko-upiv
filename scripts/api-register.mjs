import { readFile, writeFile } from 'node:fs/promises';
import { parse } from 'yaml';

const source = new URL('../contracts/openapi/openapi.yaml', import.meta.url);
const destination = new URL(
  '../contracts/openapi/reference/endpoint-register.csv',
  import.meta.url,
);
const methods = new Set([
  'get',
  'post',
  'put',
  'patch',
  'delete',
  'options',
  'head',
  'trace',
]);

function csv(value) {
  const text = String(value ?? '');
  return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

function schemas(content = {}) {
  return [
    ...new Set(
      Object.values(content).flatMap(({ schema }) => {
        if (!schema) return [];
        const ref = schema.$ref;
        return ref?.startsWith('#/components/schemas/')
          ? [ref.slice('#/components/schemas/'.length)]
          : [ref ?? '(inline)'];
      }),
    ),
  ].join(';');
}

function authentication(security = []) {
  if (!security.length || security.some((item) => !Object.keys(item).length))
    return 'Public';
  if (
    security.every(
      (item) => Object.keys(item).length === 1 && 'bearerAuth' in item,
    )
  )
    return 'Bearer';
  throw new Error('Unsupported authentication scheme in endpoint register');
}

const args = process.argv.slice(2);
if (args.length > 1 || (args.length === 1 && args[0] !== '--check'))
  throw new Error('Usage: node scripts/api-register.mjs [--check]');

// The maintained contract intentionally reuses response objects via YAML anchors.
const spec = parse(await readFile(source, 'utf8'), { maxAliasCount: 10_000 });
const rows = [
  [
    'method',
    'path',
    'operationId',
    'tag',
    'summary',
    'srd',
    'auth',
    'request',
    'response',
  ],
];
for (const [path, item] of Object.entries(spec.paths)) {
  for (const [method, operation] of Object.entries(item)) {
    if (!methods.has(method)) continue;
    rows.push([
      method.toUpperCase(),
      path,
      operation.operationId,
      (operation.tags ?? []).join(';'),
      operation.summary,
      [...new Set(operation['x-srd-requirements'] ?? [])].join(';'),
      authentication(operation.security ?? spec.security),
      schemas(operation.requestBody?.content),
      [
        ...new Set(
          Object.entries(operation.responses)
            .filter(([status]) => /^2\d\d$|^2XX$/.test(status))
            .map(([, response]) => schemas(response.content))
            .filter(Boolean),
        ),
      ].join(';'),
    ]);
  }
}
const generated = rows.map((row) => row.map(csv).join(',')).join('\n') + '\n';
if (args.includes('--check')) {
  const existing = await readFile(destination, 'utf8');
  if (existing.replaceAll('\r\n', '\n') !== generated) {
    console.error(
      'API register differs from OpenAPI. Run pnpm api:register and commit the updated CSV.',
    );
    process.exitCode = 1;
  } else {
    console.log(
      `API register matches all ${rows.length - 1} OpenAPI operations.`,
    );
  }
} else {
  await writeFile(destination, generated);
  console.log(
    `Generated API register for ${rows.length - 1} OpenAPI operations.`,
  );
}
