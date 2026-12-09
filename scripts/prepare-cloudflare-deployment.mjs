import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

// Nonempty generated configuration must be reviewed before it can reach CI deploy.
const portfolioFields = new Set([
  'configPath',
  'userConfigPath',
  'topLevelName',
  'name',
  'main',
  'compatibility_date',
  'compatibility_flags',
  'jsx_factory',
  'jsx_fragment',
  'rules',
  'assets',
  'workers_dev',
  'preview_urls',
  'python_modules',
  'dev',
  'no_bundle',
]);

function empty(value) {
  if (Array.isArray(value)) return value.length === 0;
  if (value !== null && typeof value === 'object') {
    return Object.values(value).every(empty);
  }
  return value == null;
}

export function prepareDeploymentManifest(config, target) {
  assert.ok(
    ['test', 'production'].includes(target),
    'Unknown deployment target',
  );
  assert.equal(config.name, 'christaeloranta-site');
  assert.equal(config.main, 'entry.mjs');
  assert.equal(config.workers_dev, false);
  assert.equal(config.preview_urls, false);
  assert.equal(config.no_bundle, true);
  assert.match(config.compatibility_date, /^\d{4}-\d{2}-\d{2}$/);
  assert.deepEqual(config.compatibility_flags, ['nodejs_compat']);
  assert.deepEqual(config.assets, {
    binding: 'ASSETS',
    directory: '../client',
  });
  for (const key of ['route', 'routes', 'account_id', 'env', 'build']) {
    assert.ok(
      !Object.hasOwn(config, key),
      `Unexpected deployment field: ${key}`,
    );
  }
  for (const [key, value] of Object.entries(config)) {
    assert.ok(
      portfolioFields.has(key) || empty(value),
      `Review new configuration before deployment: ${key}`,
    );
  }

  // Deliberately omit metadata, dev settings and all empty service defaults.
  return {
    name:
      target === 'production'
        ? 'christaeloranta-site-prod'
        : 'christaeloranta-site-test',
    main: config.main,
    compatibility_date: config.compatibility_date,
    compatibility_flags: config.compatibility_flags,
    rules: config.rules,
    assets: config.assets,
    no_bundle: true,
    workers_dev: target === 'test',
    preview_urls: false,
    limits: { cpu_ms: 100 },
    ...(target === 'production'
      ? {
          observability: {
            enabled: true,
            redact_query_string: true,
            logs: {
              enabled: true,
              head_sampling_rate: 1,
              invocation_logs: false,
              persist: true,
            },
            traces: { enabled: false },
          },
        }
      : {}),
  };
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  const target = process.argv[2];
  const config = JSON.parse(readFileSync('dist/server/wrangler.json', 'utf8'));
  const manifest = prepareDeploymentManifest(config, target);
  const filename =
    target === 'production' ? 'wrangler.production.json' : 'wrangler.test.json';
  writeFileSync(
    `dist/server/${filename}`,
    JSON.stringify(manifest, null, 2) + '\n',
  );
}
