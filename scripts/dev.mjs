import { spawn } from 'node:child_process';

const isWin = process.platform === 'win32';
const npx = isWin ? 'npx.cmd' : 'npx';

const api = spawn(npx, ['tsx', 'watch', 'server/index.ts'], { stdio: 'inherit', shell: isWin });
const web = spawn(npx, ['vite'], { stdio: 'inherit', shell: isWin });

const shutdown = () => {
  api.kill();
  web.kill();
  process.exit(0);
};

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
api.on('exit', (code) => {
  if (code && code !== 0) process.exitCode = code;
});
