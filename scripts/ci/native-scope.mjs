import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

const sharedFiles = new Set([
  'package.json',
  'pnpm-lock.yaml',
  'pnpm-workspace.yaml',
  '.npmrc',
  '.nvmrc',
  'turbo.json',
  'docker-compose.yml',
  'compose.yaml',
  '.github/workflows/native.yml',
  'scripts/ci/native-scope.mjs',
  'scripts/ci/native-scope.test.mjs',
  'scripts/ci/android-smoke.sh',
  'scripts/ci/start-api.sh',
]);

export function needsNativeBuild({ eventName, ref, baseSha, paths }) {
  // Releases/manual runs and an unavailable comparison always get full coverage.
  if (
    eventName === 'workflow_dispatch' ||
    ref === 'refs/heads/main' ||
    !baseSha ||
    /^0+$/.test(baseSha)
  )
    return true;
  return paths.some(
    (path) =>
      path.startsWith('apps/mobile/') ||
      path.startsWith('packages/') ||
      path.startsWith('contracts/') ||
      path.startsWith('tsconfig') ||
      sharedFiles.has(path),
  );
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  const {
    EVENT_NAME: eventName,
    GITHUB_REF: ref,
    BASE_SHA: baseSha,
    HEAD_SHA: headSha,
  } = process.env;
  // No rename detection: both old and new paths must participate in the decision.
  // A missing/invalid Git object fails this required job rather than silently skipping.
  const paths =
    baseSha && !/^0+$/.test(baseSha)
      ? execFileSync(
          'git',
          ['diff', '--name-only', '--no-renames', '-z', baseSha, headSha],
          {
            encoding: 'utf8',
          },
        )
          .split('\0')
          .filter(Boolean)
      : [];
  console.log(`run=${needsNativeBuild({ eventName, ref, baseSha, paths })}`);
}
