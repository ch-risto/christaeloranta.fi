import assert from 'node:assert/strict';
import test from 'node:test';
import path from 'node:path';
import sharp from 'sharp';
import Stripe from 'stripe';
import { identityFixture } from './auth-fixture.mjs';
import { assertCleanWebp } from '../src/server/media/images.ts';
process.env.WRANGLER_SEND_METRICS = 'false';
process.env.CLOUDFLARE_LOAD_DEV_VARS_FROM_DOT_ENV = 'false';
const { unstable_dev } = await import('wrangler');

test(
  'workerd: maintained Auth/Stripe crypto and local Images emulator (not hosted)',
  { timeout: 120000 },
  async (t) => {
    const runtime = await unstable_dev(
      path.resolve('tests/fixtures/foundation-worker.ts'),
      {
        config: path.resolve('tests/fixtures/foundation-wrangler.jsonc'),
        envFiles: [],
        ip: '127.0.0.1',
        port: 0,
        local: true,
        inspect: false,
        persist: false,
        logLevel: 'error',
        experimental: {
          forceLocal: true,
          disableDevRegistry: true,
          disableExperimentalWarning: true,
          watch: false,
        },
      },
    );
    t.after(() => runtime.stop());
    const upload = async (form) => {
      // Serialize using one FormData/Request implementation before crossing Wrangler's fetch wrapper.
      const request = new Request('http://local.invalid/image', {
        method: 'POST',
        body: form,
      });
      return runtime.fetch(request.url, {
        method: 'POST',
        headers: { 'Content-Type': request.headers.get('content-type') },
        body: new Uint8Array(await request.arrayBuffer()),
      });
    };
    await t.test(
      'official SDK JWKS verification and Stripe WebCrypto signatures execute in workerd',
      async () => {
        const f = await identityFixture();
        let response = await runtime.fetch('http://local.invalid/jwt', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            token: await f.token(),
            issuer: f.issuer,
            jwk: f.jwk,
          }),
        });
        assert.equal(response.status, 200);
        assert.equal((await response.json()).aal, 'aal2');
        response = await runtime.fetch('http://local.invalid/jwt', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            token: await f.token({ aal: 'aal1' }),
            issuer: f.issuer,
            jwk: f.jwk,
          }),
        });
        assert.equal(response.status, 400);
        const payload = JSON.stringify({
          id: 'evt_runtime_fixture',
          livemode: false,
        });
        const signature = new Stripe(
          'sk_test_fixture_only',
        ).webhooks.generateTestHeaderString({
          payload,
          secret: 'fictional-webhook-signing-secret',
        });
        response = await runtime.fetch('http://local.invalid/signature', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ payload, signature }),
        });
        assert.equal(response.status, 200);
        assert.equal((await response.json()).id, 'evt_runtime_fixture');
      },
    );
    await t.test(
      'multipart raster is re-encoded and EXIF/XMP is absent; SVG/HEIC and false MIME are rejected',
      async () => {
        const jpeg = await sharp({
          create: { width: 20, height: 30, channels: 3, background: '#123456' },
        })
          .withExif({ IFD0: { ImageDescription: 'FICTIONAL PRIVATE EXIF' } })
          .jpeg()
          .toBuffer();
        const form = new FormData();
        form.append(
          'image',
          new File([jpeg], 'fixture.jpg', { type: 'image/jpeg' }),
        );
        const response = await upload(form);
        if (response.status !== 200) assert.fail(await response.text());
        assert.equal(
          response.headers.get('cache-control'),
          'private, no-store',
        );
        const cleaned = new Uint8Array(await response.arrayBuffer());
        assertCleanWebp(cleaned);
        assert.equal((await sharp(cleaned).metadata()).exif, undefined);
        for (const [bytes, mime, name] of [
          [new TextEncoder().encode('<svg/>'), 'image/svg+xml', 'bad.svg'],
          [new Uint8Array(32), 'image/heic', 'phone.heic'],
          [jpeg, 'image/png', 'fake.png'],
        ]) {
          const invalid = new FormData();
          invalid.append('image', new File([bytes], name, { type: mime }));
          assert.equal((await upload(invalid)).status, 400);
        }
      },
    );
  },
);
