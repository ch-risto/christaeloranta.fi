import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { prepareTestManifest } from '../scripts/prepare-cloudflare-test.mjs';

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
  assert.deepEqual(built, original);
  assert.deepEqual(Object.keys(manifest).sort(), [
    'assets',
    'compatibility_date',
    'compatibility_flags',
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
