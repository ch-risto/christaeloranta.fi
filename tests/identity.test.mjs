import assert from 'node:assert/strict';
import test from 'node:test';
import { generateKeyPair } from 'jose';
import {
  verifyAdminToken,
  AccessDenied,
  managedClient,
  beginTotp,
  verifyTotp,
} from '../src/server/auth/managed.ts';
import {
  privateCookie,
  requirePost,
  randomToken,
  tokenHash,
  privateHeaders,
} from '../src/server/auth/access.ts';
import { identityFixture, subject, sessionId } from './auth-fixture.mjs';

test('managed SDK verifies signed claims and emits only minimal identity', async () => {
  const f = await identityFixture();
  const now = Math.floor(Date.now() / 1000);
  assert.deepEqual(
    await verifyAdminToken(
      f.client,
      f.issuer,
      await f.token({
        iat: now,
        exp: now + 600,
        amr: [{ method: 'totp', timestamp: now }],
      }),
    ),
    {
      kind: 'admin',
      subject,
      assurance: 'aal2',
      sessionId,
      expiresAt: now + 600,
      mfaAt: now,
    },
  );
  assert.ok(f.requests.some((r) => r.path.endsWith('/jwks.json')));
});
test('managed JWT boundary denies wrong signature, issuer, audience, role, AAL1, expiry and malformed identity', async () => {
  const f = await identityFixture();
  const foreign = await generateKeyPair('ES256');
  await assert.rejects(
    verifyAdminToken(f.client, f.issuer, await f.token({}, foreign.privateKey)),
    AccessDenied,
  );
  for (const claims of [
    { iss: 'https://other.invalid/auth/v1' },
    { aud: 'anon' },
    { role: 'service_role' },
    { aal: 'aal1' },
    { exp: Math.floor(Date.now() / 1000) - 1 },
    { iat: Math.floor(Date.now() / 1000) + 1000 },
    { sub: 'invalid' },
    { session_id: 'invalid' },
    { is_anonymous: true },
    { aud: ['authenticated', 'other'] },
    { amr: [] },
    { nbf: 'invalid' },
  ])
    await assert.rejects(
      verifyAdminToken(f.client, f.issuer, await f.token(claims)),
      AccessDenied,
    );
  for (const raw of ['', 'not-a-jwt', 'x'.repeat(16001)])
    await assert.rejects(
      verifyAdminToken(f.client, f.issuer, raw),
      AccessDenied,
    );
});
test('managed configuration rejects insecure origins and privileged keys', () => {
  for (const url of [
    'http://identity.invalid',
    'https://identity.invalid/path',
    'https://user:pass@identity.invalid',
  ]) {
    assert.throws(() => managedClient(url, 'sb_publishable_fictional_fixture'));
  }
  assert.throws(() =>
    managedClient('https://identity.invalid', 'sb_secret_not-a-real-key'),
  );
});
test('private link tokens, cookies and POST/CSRF controls fail closed', async () => {
  const csrf = randomToken();
  const request = (method = 'POST', origin = 'https://local.invalid') =>
    new Request('https://local.invalid', {
      method,
      headers: { Origin: origin, Cookie: '__Host-atelier-csrf=' + csrf },
    });
  assert.match(csrf, /^[A-Za-z0-9_-]{43}$/);
  assert.equal((await tokenHash(csrf)).length, 64);
  assert.notEqual(await tokenHash(randomToken()), await tokenHash(csrf));
  assert.match(
    privateCookie('__Host-atelier-resource', csrf, 600),
    /Path=\/; Secure; HttpOnly; SameSite=Strict; Max-Age=600/,
  );
  for (const method of ['GET', 'HEAD', 'PUT'])
    assert.throws(
      () => requirePost(request(method), 'https://local.invalid', csrf),
      AccessDenied,
    );
  assert.throws(
    () =>
      requirePost(
        request('POST', 'https://foreign.invalid'),
        'https://local.invalid',
        csrf,
      ),
    AccessDenied,
  );
  assert.throws(
    () => requirePost(request(), 'https://local.invalid', randomToken()),
    AccessDenied,
  );
  requirePost(request(), 'https://local.invalid', csrf);
  assert.equal(privateHeaders['Cache-Control'], 'private, no-store');
  assert.equal(privateHeaders['X-Robots-Tag'], 'noindex, nofollow');
});
test('official managed TOTP enrollment/challenge/verify contract (provider fixture only)', async () => {
  const factor = '40000000-0000-0000-0000-000000000001';
  let f;
  f = await identityFixture(async (url, init) => {
    if (url.pathname === '/auth/v1/factors')
      return Response.json({
        id: factor,
        type: 'totp',
        totp: {
          qr_code: '<svg/>',
          secret: 'fictional-totp-only',
          uri: 'otpauth://totp/Fictional',
        },
      });
    if (url.pathname.endsWith('/challenge'))
      return Response.json({
        id: '50000000-0000-0000-0000-000000000001',
        type: 'totp',
        expires_at: Math.floor(Date.now() / 1000) + 60,
      });
    if (url.pathname.endsWith('/verify')) {
      if (JSON.parse(init.body).code !== '123456')
        return Response.json(
          {
            code: 'mfa_verification_failed',
            message: 'Fictional invalid code',
          },
          { status: 422 },
        );
      return Response.json({
        access_token: await f.token(),
        refresh_token: 'fictional-refresh-only',
        token_type: 'bearer',
        expires_in: 600,
        user: { id: subject },
      });
    }
    return null;
  });
  await f.client.auth.setSession({
    access_token: await f.token({
      aal: 'aal1',
      amr: [{ method: 'password', timestamp: Math.floor(Date.now() / 1000) }],
    }),
    refresh_token: 'fictional-refresh-only',
  });
  assert.equal((await beginTotp(f.client)).id, factor);
  await assert.rejects(verifyTotp(f.client, factor, '000000'), AccessDenied);
  await assert.rejects(verifyTotp(f.client, factor, 'invalid'), AccessDenied);
  const verified = await verifyTotp(f.client, factor, '123456');
  assert.equal(
    (await verifyAdminToken(f.client, f.issuer, verified.access_token))
      .assurance,
    'aal2',
  );
});
