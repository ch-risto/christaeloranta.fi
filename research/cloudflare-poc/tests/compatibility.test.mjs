import assert from 'node:assert/strict';
import { before, after, test } from 'node:test';
import { builtinModules } from 'node:module';
import { mkdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { Miniflare, createFetchMock } from 'miniflare';
import { generateKeyPair, exportJWK, SignJWT } from 'jose';
import Stripe from 'stripe';
import { Client } from 'pg';
import sharp from 'sharp';

const directory = fileURLToPath(new URL('../', import.meta.url));
const connectionString =
  'postgresql://poc:local-fixture-only@127.0.0.1:55439/postgres';
const mock = createFetchMock();
mock.disableNetConnect();
let runtime, db, privateKey, jwk;
const evidence = [];
const issuer = 'https://supabase.poc.invalid/auth/v1';
const token = async (claims = {}, key = privateKey) =>
  new SignJWT({ aal: 'aal2', ...claims })
    .setProtectedHeader({ alg: 'ES256', kid: 'local-key' })
    .setIssuer(issuer)
    .setAudience('authenticated')
    .setSubject('fictional-owner')
    .setIssuedAt()
    .setExpirationTime('5m')
    .sign(key);
const request = (route, options) =>
  runtime.dispatchFetch(`http://local.invalid${route}`, options);

before(async () => {
  await mkdir(`${directory}/.bundle`, { recursive: true });
  await mkdir(`${directory}/.evidence`, { recursive: true });
  await build({
    entryPoints: [`${directory}/probes/worker.mjs`],
    outfile: `${directory}/.bundle/worker.mjs`,
    bundle: true,
    format: 'esm',
    platform: 'node',
    target: 'es2022',
    conditions: ['workerd'],
    external: [
      ...builtinModules,
      ...builtinModules.map((name) => `node:${name}`),
      'cloudflare:*',
      'pg-native',
    ],
    banner: {
      js: "import { createRequire } from 'node:module'; const require = createRequire('/poc/worker.mjs');",
    },
  });
  const pair = await generateKeyPair('ES256', { extractable: true });
  privateKey = pair.privateKey;
  jwk = {
    ...(await exportJWK(pair.publicKey)),
    kid: 'local-key',
    alg: 'ES256',
    use: 'sig',
  };
  mock
    .get('https://supabase.poc.invalid')
    .intercept({ path: '/auth/v1/.well-known/jwks.json' })
    .reply(
      200,
      { keys: [jwk] },
      { headers: { 'Content-Type': 'application/json' } },
    )
    .persist();
  runtime = new Miniflare({
    modules: true,
    scriptPath: `${directory}/.bundle/worker.mjs`,
    compatibilityDate: '2026-03-05',
    compatibilityFlags: ['nodejs_compat'],
    fetchMock: mock,
    images: { binding: 'IMAGES' },
    hyperdrives: { HYPERDRIVE: connectionString },
    bindings: { POC_DATABASE_URL: connectionString },
  });
  await runtime.ready;
  db = new Client({ connectionString });
  await db.connect();
  await db.query(`CREATE TABLE IF NOT EXISTS poc_values (id text PRIMARY KEY, value integer NOT NULL CHECK(value >= 0));
    TRUNCATE poc_values; INSERT INTO poc_values VALUES ('source',100),('target',0);
    CREATE TABLE IF NOT EXISTS poc_jobs (id integer PRIMARY KEY, state text, attempts integer DEFAULT 0, lease_until timestamptz);
    TRUNCATE poc_jobs;`);
});

after(async () => {
  await writeFile(
    `${directory}/.evidence/compatibility-results.json`,
    JSON.stringify(evidence, null, 2),
  );
  await db?.end();
  // Let PostgreSQL TCP close notifications finish before shutting down the local proxy.
  await new Promise((resolve) => setTimeout(resolve, 300));
  await runtime?.dispose();
  await mock.close();
});

test('workerd: Supabase SDK uses REST transport (provider fixture, not a hosted Supabase test)', async () => {
  mock
    .get('https://supabase.poc.invalid')
    .intercept({ path: '/rest/v1/probe?select=id' })
    .reply(200, [{ id: 'fictional' }], {
      headers: { 'Content-Type': 'application/json' },
    });
  const response = await request('/rest');
  assert.deepEqual((await response.json()).data, [{ id: 'fictional' }]);
  evidence.push({
    test: 'supabase-rest',
    result: 'passed',
    level: 'real SDK in workerd, mocked provider',
  });
});

test('workerd: Supabase SDK verifies JWT crypto; MFA assurance and resource guards fail closed', async () => {
  assert.equal((await request('/auth')).status, 403);
  const aal1 = await token({ aal: 'aal1' });
  assert.equal(
    (await request('/auth', { headers: { Authorization: `Bearer ${aal1}` } }))
      .status,
    403,
  );
  const aal2 = await token();
  assert.equal(
    (await request('/auth', { headers: { Authorization: `Bearer ${aal2}` } }))
      .status,
    200,
  );
  const wrongKey = (await generateKeyPair('ES256')).privateKey;
  assert.equal(
    (
      await request('/auth', {
        headers: { Authorization: `Bearer ${await token({}, wrongKey)}` },
      })
    ).status,
    403,
  );
  const expired = await new SignJWT({ aal: 'aal2' })
    .setProtectedHeader({ alg: 'ES256', kid: 'local-key' })
    .setIssuer(issuer)
    .setAudience('authenticated')
    .setSubject('fictional-owner')
    .setExpirationTime(1)
    .sign(privateKey);
  assert.equal(
    (
      await request('/auth', {
        headers: { Authorization: `Bearer ${expired}` },
      })
    ).status,
    403,
  );
  evidence.push({
    test: 'auth-crypto-aal2',
    result: 'passed',
    level:
      'real JWT signature/expiry, fictional JWKS; hosted MFA enrollment/recovery not tested',
  });
});

test('workerd: signed Stripe webhook accepts exact body and rejects tampering', async () => {
  const body = JSON.stringify({
    id: 'evt_local_fixture',
    type: 'payment_intent.succeeded',
    data: { object: {} },
  });
  const stripe = new Stripe('local-not-a-key');
  const header = stripe.webhooks.generateTestHeaderString({
    payload: body,
    secret: 'local-webhook-fixture-only',
  });
  assert.equal(
    (
      await request('/stripe', {
        method: 'POST',
        headers: { 'stripe-signature': header },
        body,
      })
    ).status,
    200,
  );
  assert.equal(
    (
      await request('/stripe', {
        method: 'POST',
        headers: { 'stripe-signature': header },
        body: `${body} `,
      })
    ).status,
    400,
  );
  evidence.push({
    test: 'stripe-webhook',
    result: 'passed',
    level: 'real SDK + workerd WebCrypto, synthetic signed payload',
  });
});

test('workerd: Stripe fetch SDK creates a session against a local provider fixture', async () => {
  mock
    .get('https://api.stripe.com')
    .intercept({ path: '/v1/checkout/sessions', method: 'POST' })
    .reply(
      200,
      { id: 'cs_local_fixture' },
      { headers: { 'Content-Type': 'application/json' } },
    );
  assert.equal(
    (await (await request('/stripe-api')).json()).id,
    'cs_local_fixture',
  );
  evidence.push({
    test: 'stripe-sdk-fetch',
    result: 'passed',
    level: 'mocked API; no actual Checkout Session or payment created',
  });
});

test('workerd: PostgreSQL commit, injected rollback and concurrent transactions against real local PG', async () => {
  const rollbackResponse = await request('/transaction?rollback');
  assert.equal(
    rollbackResponse.status,
    200,
    await rollbackResponse.clone().text(),
  );
  assert.equal((await rollbackResponse.json()).rolledBack, true);
  assert.equal(
    (await db.query("SELECT value FROM poc_values WHERE id='source'")).rows[0]
      .value,
    100,
  );
  const responses = await Promise.all(
    Array.from({ length: 10 }, () => request('/transaction')),
  );
  for (const response of responses)
    assert.equal(response.status, 200, await response.text());
  const rows = (await db.query('SELECT id,value FROM poc_values ORDER BY id'))
    .rows;
  assert.deepEqual(rows, [
    { id: 'source', value: 90 },
    { id: 'target', value: 10 },
  ]);
  evidence.push({
    test: 'postgres-transactions',
    result: 'passed',
    level:
      'real local PostgreSQL 17 via local Hyperdrive binding from workerd; hosted Supabase/Hyperdrive not tested',
  });
});

test('workerd: private image rejects anonymous and wrong project; authorized response is no-store', async () => {
  const auth = { Authorization: `Bearer ${await token()}` };
  assert.equal((await request('/private-image')).status, 403);
  assert.equal(
    (await request('/private-image?project=project-two', { headers: auth }))
      .status,
    403,
  );
  mock
    .get('https://supabase.poc.invalid')
    .intercept({
      path: '/storage/v1/object/private-probe/fictional.jpg',
      headers: { authorization: auth.Authorization },
    })
    .reply(200, 'fictional-bytes', {
      headers: { 'Content-Type': 'image/jpeg' },
    });
  const response = await request('/private-image', { headers: auth });
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('Cache-Control'), 'private, no-store');
  evidence.push({
    test: 'private-media',
    result: 'passed',
    level: 'real auth guard and headers, mocked Storage; bucket RLS not tested',
  });
});

test('workerd: multipart mobile-style JPEG -> image binding WebP removes EXIF', async () => {
  const input = await sharp({
    create: { width: 64, height: 64, channels: 3, background: '#215154' },
  })
    .jpeg()
    .withExif({ IFD0: { Artist: 'Fictional EXIF probe' } })
    .toBuffer();
  assert.ok((await sharp(input).metadata()).exif);
  const form = new FormData();
  form.set(
    'image',
    new File([input], 'fictional-mobile.jpg', { type: 'image/jpeg' }),
  );
  const wireRequest = new Request('http://local.invalid/image', {
    method: 'POST',
    body: form,
  });
  const response = await request('/image', {
    method: 'POST',
    headers: {
      ...Object.fromEntries(wireRequest.headers),
      Authorization: `Bearer ${await token()}`,
    },
    body: await wireRequest.arrayBuffer(),
  });
  assert.equal(response.status, 200, await response.clone().text());
  const metadata = await sharp(
    Buffer.from(await response.arrayBuffer()),
  ).metadata();
  assert.equal(metadata.format, 'webp');
  assert.equal(metadata.width, 32);
  assert.equal(metadata.exif, undefined);
  evidence.push({
    test: 'multipart-images-exif',
    result: 'passed',
    level:
      'local Images emulator; no physical phone, HEIC or hosted Images validation',
  });
});

test('workerd: durable job retries provider failure without losing its row', async () => {
  await db.query("INSERT INTO poc_jobs(id,state) VALUES (1,'pending')");
  mock
    .get('https://delivery.poc.invalid')
    .intercept({ path: '/send', method: 'POST' })
    .reply(503, 'retry');
  assert.equal((await request('/job')).status, 503);
  assert.equal(
    (await db.query('SELECT state FROM poc_jobs WHERE id=1')).rows[0].state,
    'pending',
  );
  mock
    .get('https://delivery.poc.invalid')
    .intercept({ path: '/send', method: 'POST' })
    .reply(200, 'accepted');
  const worker = await runtime.getWorker();
  const result = await worker.scheduled({
    cron: '* * * * *',
    scheduledTime: Date.now(),
  });
  assert.equal(result.outcome, 'ok');
  const row = (await db.query('SELECT state,attempts FROM poc_jobs WHERE id=1'))
    .rows[0];
  assert.deepEqual(row, { state: 'sent', attempts: 2 });
  evidence.push({
    test: 'scheduled-durable-retry',
    result: 'passed',
    level:
      'workerd scheduled handler + real PG; hosted scheduler delivery/SLA not tested',
  });
});

test('workerd: a later tick reclaims an expired lease and leaves completed jobs alone', async () => {
  await db.query(
    "INSERT INTO poc_jobs(id,state,attempts,lease_until) VALUES (2,'processing',1,now()-interval '1 minute')",
  );
  let deliveries = 0;
  mock
    .get('https://delivery.poc.invalid')
    .intercept({ path: '/send', method: 'POST' })
    .reply(() => {
      deliveries++;
      return { statusCode: 200, data: 'accepted' };
    });
  const worker = await runtime.getWorker();
  assert.equal(
    (await worker.scheduled({ cron: '* * * * *', scheduledTime: Date.now() }))
      .outcome,
    'ok',
  );
  assert.equal(
    (await worker.scheduled({ cron: '* * * * *', scheduledTime: Date.now() }))
      .outcome,
    'ok',
  );
  assert.equal(deliveries, 1);
  assert.deepEqual(
    (await db.query('SELECT state,attempts FROM poc_jobs WHERE id=2')).rows[0],
    { state: 'sent', attempts: 2 },
  );
  evidence.push({
    test: 'expired-lease-recovery',
    result: 'passed',
    level:
      'simulated stale processing row; process kill, fencing and external exactly-once not proved',
  });
});
