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

export function prepareTestManifest(config) {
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
      `Review new configuration before test deployment: ${key}`,
    );
  }

  // Deliberately omit metadata, dev settings and all empty service defaults.
  return {
    name: 'christaeloranta-site-test',
    main: config.main,
    compatibility_date: config.compatibility_date,
    compatibility_flags: config.compatibility_flags,
    rules: config.rules,
    assets: config.assets,
    no_bundle: true,
    workers_dev: true,
    preview_urls: false,
  };
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  const config = JSON.parse(readFileSync('dist/server/wrangler.json', 'utf8'));
  writeFileSync(
    'dist/server/wrangler.test.json',
    JSON.stringify(prepareTestManifest(config), null, 2) + '\n',
  );
}
