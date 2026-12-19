import { spawnSync } from 'node:child_process';

const res = spawnSync(process.platform === 'win32' ? 'npx.cmd' : 'npx', ['vite', 'build'], {
  stdio: 'inherit',
  shell: process.platform === 'win32',
  env: { ...process.env, BUILD_TARGET: 'electron' },
});

if (res.status !== 0) {
  process.exit(res.status ?? 1);
}
