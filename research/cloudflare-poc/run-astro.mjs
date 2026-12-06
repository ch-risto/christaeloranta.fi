import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const cwd = fileURLToPath(new URL('./.fixture/', import.meta.url));
const cli = fileURLToPath(
  new URL('./node_modules/astro/bin/astro.mjs', import.meta.url),
);
const command = process.argv[2];
if (!['build', 'check'].includes(command))
  throw new Error('Only local build/check are allowed.');
const result = spawnSync(process.execPath, [cli, command], {
  cwd,
  stdio: 'inherit',
  env: {
    ...process.env,
    ASTRO_TELEMETRY_DISABLED: '1',
    WRANGLER_SEND_METRICS: 'false',
  },
});
process.exit(result.status ?? 1);
