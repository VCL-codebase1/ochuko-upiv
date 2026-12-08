import { spawnSync } from 'node:child_process';

const source = 'contracts/openapi/openapi.yaml';
const baseline = process.argv[2] ?? 'contracts/baselines/v1.0.0-draft.1.yaml';
const revision = process.argv[3] ?? source;
const result = spawnSync(
  'oasdiff',
  ['breaking', '--fail-on', 'ERR', baseline, revision],
  {
    stdio: 'inherit',
  },
);
if (result.error) console.error(result.error.message);
process.exitCode = result.status ?? 1;
