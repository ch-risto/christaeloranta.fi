import assert from 'node:assert/strict';
import test from 'node:test';
import { boundedBytes } from '../src/server/http/body.ts';
import { normalizeImage, multipartImage } from '../src/server/media/images.ts';
import {
  foundationFetch,
  scheduledFoundation,
} from '../src/server/foundation.ts';
import { reportHealthyRun } from '../src/server/operations/monitor.ts';

test('independent monitor receives an approved healthy signal without data or redirects', async () => {
  const config = {
    approved: true,
    url: 'https://hc-ping.com/70000000-0000-0000-0000-000000000001',
  };
  let calls = 0;
  const transport = async (url, init) => {
    calls++;
    assert.equal(new URL(url).origin, 'https://hc-ping.com');
    assert.equal(init.body, undefined);
    assert.equal(init.headers, undefined);
    assert.equal(init.redirect, 'error');
    return new Response('OK');
  };
  await reportHealthyRun(false, config, transport);
  await reportHealthyRun(true, { ...config, approved: false }, transport);
  assert.equal(calls, 0);
  await reportHealthyRun(true, config, transport);
  assert.equal(calls, 1);
  await assert.rejects(
    reportHealthyRun(
      true,
      {
        ...config,
        url: 'https://foreign.invalid/' + config.url.split('/').pop(),
      },
      transport,
    ),
    /configuration/,
  );
  assert.equal(calls, 1);
});

test('streamed body caps and aborts do not depend on Content-Length', async () => {
  const stream = () =>
    new ReadableStream({
      start(c) {
        c.enqueue(new Uint8Array(4));
        c.enqueue(new Uint8Array(4));
        c.close();
      },
    });
  assert.equal((await boundedBytes(stream(), 8)).length, 8);
  await assert.rejects(boundedBytes(stream(), 7), /too large/);
  let cancelled = false;
  const stalled = new ReadableStream({
    cancel() {
      cancelled = true;
    },
  });
  const abort = new AbortController();
  const result = boundedBytes(stalled, 8, abort.signal);
  abort.abort();
  await assert.rejects(result, /aborted/);
  assert.equal(cancelled, true);
  await assert.rejects(
    multipartImage(
      new Request('https://local.invalid', {
        method: 'POST',
        body: 'not multipart',
      }),
    ),
    /Multipart/,
  );
});

test('image size and decoded pixel caps reject before a transform can run', async () => {
  const images = {
    info: async () => ({ width: 6000, height: 5000, format: 'image/jpeg' }),
    input: () => assert.fail('oversized raster must not transform'),
  };
  const jpeg = new File([new Uint8Array([255, 216, 255, 1])], 'fixture.jpg', {
    type: 'image/jpeg',
  });
  await assert.rejects(normalizeImage(jpeg, images), /pixel limit/);
  await assert.rejects(
    normalizeImage(new File([new Uint8Array(8000001)], 'large.jpg'), images),
    /size limit/,
  );
});

test('foundation is closed by default and missing protected-test configuration fails generically', async () => {
  const request = new Request('https://local.invalid/__foundation/health');
  assert.equal((await foundationFetch(request, {})).status, 404);
  assert.equal(await scheduledFoundation({}), undefined);
  const response = await foundationFetch(request, {
    ATELIER_MODE: 'protected-test',
  });
  assert.equal(response.status, 503);
  assert.deepEqual(await response.json(), {
    error: 'Foundation operation unavailable',
  });
  assert.equal(response.headers.get('cache-control'), 'private, no-store');
});
