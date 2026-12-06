import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  sendContact,
  validateContact,
  contactEndpoint,
  unconfirmedMessage,
} from '../src/lib/contact.ts';

const values = {
  name: 'Testi Esimerkki',
  email: 'testi@example.invalid',
  message: 'Fiktiivinen paikallinen testiviesti.',
};
const json = (body, status = 200) => Response.json(body, { status });

test('invalid, empty and oversized fields are rejected before fetch', async () => {
  for (const invalid of [
    { ...values, name: '' },
    { ...values, name: 'a'.repeat(101) },
    { ...values, name: 'name\r\nInjected: value' },
    { ...values, email: 'not-an-address' },
    { ...values, email: 'a'.repeat(255) },
    { ...values, message: '  ' },
    { ...values, message: 'a'.repeat(5001) },
  ]) {
    assert.ok(Object.keys(validateContact(invalid)).length);
    const result = await sendContact(invalid, {
      fetcher: () => {
        assert.fail('invalid input reached provider');
      },
    });
    assert.equal(result.ok, false);
  }
});

test('only explicit HTTP+JSON success confirms sending; target and fields are fixed', async () => {
  const result = await sendContact(
    {
      ...values,
      redirect: 'https://example.invalid',
      ccemail: 'other@example.invalid',
    },
    {
      fetcher: async (url, init) => {
        assert.equal(url, contactEndpoint);
        assert.equal(new URL(url).search, '');
        assert.equal(init.method, 'POST');
        assert.equal(init.credentials, 'omit');
        assert.equal(init.redirect, 'error');
        assert.equal(init.referrerPolicy, 'strict-origin');
        assert.ok(init.signal instanceof AbortSignal);
        const body = JSON.parse(init.body);
        assert.deepEqual(
          Object.keys(body).sort(),
          ['access_key', 'subject', 'name', 'email', 'message'].sort(),
        );
        assert.equal(body.email, values.email);
        return json({ success: true });
      },
    },
  );
  assert.deepEqual(result, { ok: true });
});

test('provider failures and malformed/oversized responses never confirm or echo personal data', async () => {
  const responses = [
    () => json({ success: true, message: values.email }, 500),
    () => json({ success: false, message: values.email }),
    () => json({ success: 'true' }),
    () => json({}),
    () => json(null),
    () =>
      new Response('<html>error</html>', {
        headers: { 'Content-Type': 'text/html' },
      }),
    () =>
      new Response('{broken', {
        headers: { 'Content-Type': 'application/json' },
      }),
    () =>
      new Response(' '.repeat(32_769), {
        headers: { 'Content-Type': 'application/json' },
      }),
  ];
  for (const response of responses) {
    const result = await sendContact(values, {
      fetcher: async () => response(),
    });
    assert.deepEqual(result, { ok: false, message: unconfirmedMessage });
    assert.ok(!JSON.stringify(result).includes(values.email));
  }
});

test('network exceptions and timeouts are bounded and do not retry', async () => {
  let calls = 0;
  let signal;
  const result = await sendContact(values, {
    timeoutMs: 15,
    fetcher: async (_, init) => {
      calls++;
      signal = init.signal;
      return new Promise(() => {});
    },
  });
  assert.equal(calls, 1);
  assert.equal(signal.aborted, true);
  assert.deepEqual(result, { ok: false, message: unconfirmedMessage });
  assert.deepEqual(
    await sendContact(values, {
      fetcher: async () => {
        throw new Error(values.email);
      },
    }),
    result,
  );
});

test('timeout also bounds a stalled response body', async () => {
  const result = await sendContact(values, {
    timeoutMs: 15,
    fetcher: async () =>
      new Response(new ReadableStream({ start() {} }), {
        headers: { 'Content-Type': 'application/json' },
      }),
  });
  assert.deepEqual(result, { ok: false, message: unconfirmedMessage });
});
