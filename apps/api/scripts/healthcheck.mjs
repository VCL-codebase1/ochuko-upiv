import { createConnection } from 'node:net';
import { spawnSync } from 'node:child_process';

const socket = createConnection({
  host: '127.0.0.1',
  port: Number(process.env.PORT ?? 3000),
});
socket.setTimeout(2000);
socket.once('error', () => {
  process.exitCode = 1;
});
socket.once('timeout', () => {
  socket.destroy(new Error('Listener timeout'));
});
socket.once('connect', () => {
  socket.destroy();
  const result = spawnSync(process.execPath, ['scripts/db.mjs', 'ready'], {
    timeout: 4000,
    stdio: 'inherit',
  });
  process.exitCode = result.status ?? 1;
});
