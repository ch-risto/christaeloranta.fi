import path from 'node:path';
import { readFile } from 'node:fs/promises';

// Test-process settings only: no remote bindings, credentials or metric upload.
process.env.WRANGLER_SEND_METRICS = 'false';
process.env.CLOUDFLARE_LOAD_DEV_VARS_FROM_DOT_ENV = 'false';
const { unstable_dev } = await import('wrangler');

export async function startRuntime() {
  const configPath = path.resolve('dist/server/wrangler.json');
  const config = JSON.parse(await readFile(configPath, 'utf8'));
  const worker = await unstable_dev(
    path.resolve(path.dirname(configPath), config.main),
    {
      config: configPath,
      envFiles: [],
      ip: '127.0.0.1',
      port: 0,
      local: true,
      inspect: false,
      persist: false,
      logLevel: 'error',
      experimental: {
        forceLocal: true,
        testScheduled: true,
        disableDevRegistry: true,
        disableExperimentalWarning: true,
        watch: false,
      },
    },
  );
  // Wrangler's original-URL header must be regenerated for each redirect hop.
  // Return raw redirects; the browser or test makes the next request explicitly.
  return {
    ...worker,
    fetch: (input, init) =>
      worker.fetch(input, { ...init, redirect: 'manual' }),
  };
}
