import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { prepareTestManifest } from '../scripts/prepare-cloudflare-test.mjs';
import { prepareDeploymentManifest } from '../scripts/prepare-cloudflare-deployment.mjs';

const built = JSON.parse(await readFile('dist/server/wrangler.json', 'utf8'));

test('test deployment uses the built portfolio with only Static Assets', () => {
  const original = structuredClone(built);
  const manifest = prepareTestManifest(built);
  assert.equal(manifest.name, 'christaeloranta-site-test');
  assert.equal(manifest.workers_dev, true);
  assert.equal(manifest.preview_urls, false);
  assert.equal(manifest.main, built.main);
  assert.deepEqual(manifest.assets, built.assets);
  assert.equal(manifest.no_bundle, true);
  assert.deepEqual(manifest.limits, { cpu_ms: 100 });
  assert.deepEqual(built, original);
  assert.deepEqual(Object.keys(manifest).sort(), [
    'assets',
    'compatibility_date',
    'compatibility_flags',
    'limits',
    'main',
    'name',
    'no_bundle',
    'preview_urls',
    'rules',
    'workers_dev',
  ]);
});

test('test deployment rejects routes, account overrides and nested build environments', () => {
  for (const key of ['routes', 'route', 'account_id', 'env', 'build']) {
    assert.throws(() => prepareTestManifest({ ...built, [key]: [] }), key);
  }
});

test('test deployment rejects new services, secrets, schedules and unknown options', () => {
  for (const [key, value] of Object.entries({
    kv_namespaces: [{ binding: 'PRIVATE', id: 'fixture' }],
    services: [{ binding: 'OTHER', service: 'fixture' }],
    durable_objects: { bindings: [{ name: 'STATE', class_name: 'State' }] },
    triggers: { crons: ['* * * * *'] },
    vars: { PRIVATE_VALUE: 'fixture' },
    images: { binding: 'IMAGES' },
    secrets: ['PRIVATE_VALUE'],
    limits: { cpu_ms: 100 },
    future_binding: { binding: 'UNREVIEWED' },
  })) {
    assert.throws(() => prepareTestManifest({ ...built, [key]: value }), key);
  }
});

test('test deployment rejects another source Worker or asset directory', () => {
  for (const change of [
    { name: 'another-worker' },
    { main: '../../private/entry.mjs' },
    { assets: { binding: 'ASSETS', directory: '../../docs/private' } },
    { assets: { ...built.assets, run_worker_first: true } },
    { no_bundle: false },
    { compatibility_flags: ['nodejs_compat', 'unreviewed_flag'] },
  ]) {
    assert.throws(() => prepareTestManifest({ ...built, ...change }));
  }
});

test('test deployment requires the source configuration to keep public URLs disabled', () => {
  for (const key of ['workers_dev', 'preview_urls']) {
    assert.throws(() => prepareTestManifest({ ...built, [key]: true }), key);
  }
});

test('production uses a distinct Worker with no public URL and a bounded CPU budget', () => {
  const original = structuredClone(built);
  const manifest = prepareDeploymentManifest(built, 'production');
  assert.equal(manifest.name, 'christaeloranta-site-prod');
  assert.equal(manifest.workers_dev, false);
  assert.equal(manifest.preview_urls, false);
  assert.deepEqual(manifest.limits, { cpu_ms: 100 });
  assert.deepEqual(manifest.assets, built.assets);
  assert.deepEqual(manifest.observability, {
    enabled: true,
    redact_query_string: true,
    logs: {
      enabled: true,
      head_sampling_rate: 1,
      invocation_logs: false,
      persist: true,
    },
    traces: { enabled: false },
  });
  assert.equal(Object.hasOwn(manifest, 'route'), false);
  assert.equal(Object.hasOwn(manifest, 'routes'), false);
  assert.equal(Object.hasOwn(manifest, 'account_id'), false);
  assert.deepEqual(built, original);
});

test('production refuses unreviewed services, routing, credentials and CPU overrides', () => {
  for (const [key, value] of Object.entries({
    routes: [],
    account_id: 'fixture',
    env: {},
    vars: { PRIVATE_VALUE: 'fixture' },
    kv_namespaces: [{ binding: 'PRIVATE', id: 'fixture' }],
    services: [{ binding: 'OTHER', service: 'fixture' }],
    triggers: { crons: ['* * * * *'] },
    limits: { cpu_ms: 300000 },
    observability: { enabled: true },
  })) {
    assert.throws(
      () => prepareDeploymentManifest({ ...built, [key]: value }, 'production'),
      key,
    );
  }
});

test('production refuses changed entrypoints, assets or source URL settings', () => {
  for (const change of [
    { main: '../../private/entry.mjs' },
    { assets: { binding: 'ASSETS', directory: '../../docs/private' } },
    { workers_dev: true },
    { preview_urls: true },
  ]) {
    assert.throws(() =>
      prepareDeploymentManifest({ ...built, ...change }, 'production'),
    );
  }
});

test('deployment never guesses an omitted or unknown target', () => {
  for (const target of [
    undefined,
    '',
    'prod',
    'main',
    'toString',
    '../production',
  ]) {
    assert.throws(() => prepareDeploymentManifest(built, target));
  }
  assert.deepEqual(
    prepareDeploymentManifest(built, 'test'),
    prepareTestManifest(built),
  );
});
