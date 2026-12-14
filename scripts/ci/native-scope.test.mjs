import assert from 'node:assert/strict';
import test from 'node:test';
import { needsNativeBuild } from './native-scope.mjs';

const context = {
  eventName: 'pull_request',
  ref: 'refs/pull/1/merge',
  baseSha: 'abc123',
};

test('backend, migrations, API tests and documentation skip native compilation', () => {
  assert.equal(
    needsNativeBuild({
      ...context,
      paths: [
        'apps/api/src/modules/education/education.module.ts',
        'infrastructure/database/migrations/003_consumer_education.sql',
        'tests/performance/api.js',
        'tests/security/http.mjs',
        'docs/engineering/TESTING_STRATEGY.md',
      ],
    }),
    false,
  );
});

test('mobile, shared contracts/dependencies and native tooling require builds', () => {
  for (const path of [
    'apps/mobile/src/App.tsx',
    'packages/api-client/src/generated.ts',
    'packages/tooling/tsconfig.base.json',
    'contracts/openapi/openapi.yaml',
    'pnpm-lock.yaml',
    'pnpm-workspace.yaml',
    'package.json',
    '.nvmrc',
    '.github/workflows/native.yml',
    'scripts/ci/native-scope.mjs',
    'scripts/ci/android-smoke.sh',
  ]) {
    assert.equal(needsNativeBuild({ ...context, paths: [path] }), true, path);
  }
});

test('deleting or moving a mobile file still requires native coverage', () => {
  assert.equal(
    needsNativeBuild({
      ...context,
      paths: ['apps/mobile/old.ts', 'apps/api/moved.ts'],
    }),
    true,
  );
});

test('dev backend pushes skip, main releases and manual runs always build', () => {
  const paths = ['apps/api/src/app.module.ts'];
  assert.equal(
    needsNativeBuild({
      ...context,
      eventName: 'push',
      ref: 'refs/heads/dev',
      paths,
    }),
    false,
  );
  assert.equal(
    needsNativeBuild({ ...context, ref: 'refs/heads/main', paths }),
    true,
  );
  assert.equal(
    needsNativeBuild({ ...context, eventName: 'workflow_dispatch', paths }),
    true,
  );
});

test('unknown comparison runs native builds conservatively', () => {
  for (const baseSha of [
    undefined,
    '',
    '0000000000000000000000000000000000000000',
  ]) {
    assert.equal(needsNativeBuild({ ...context, baseSha, paths: [] }), true);
  }
});
