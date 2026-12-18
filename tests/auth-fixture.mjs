import { generateKeyPair, exportJWK, SignJWT } from 'jose';
import { managedClient } from '../src/server/auth/managed.ts';

export const subject = '10000000-0000-0000-0000-000000000001';
export const sessionId = '30000000-0000-0000-0000-000000000001';
export const issuer = 'https://identity.fixture.invalid/auth/v1';
let sequence = 0;
export async function identityFixture(extra = async () => null) {
  // Supabase intentionally caches JWKS by project; independent signing fixtures need independent projects.
  const origin = `https://identity-${++sequence}.fixture.invalid`;
  const issuer = origin + '/auth/v1';
  const { privateKey, publicKey } = await generateKeyPair('ES256');
  const jwk = {
    ...(await exportJWK(publicKey)),
    kid: 'fixture-key',
    alg: 'ES256',
    use: 'sig',
  };
  const requests = [];
  const transport = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    requests.push({ path: url.pathname, method: init?.method ?? 'GET' });
    if (url.pathname === '/auth/v1/.well-known/jwks.json')
      return Response.json({ keys: [jwk] });
    if (url.pathname === '/auth/v1/user')
      return Response.json({
        id: subject,
        aud: 'authenticated',
        role: 'authenticated',
        factors: [],
      });
    const response = await extra(url, init);
    if (response) return response;
    throw new Error('Unexpected fixture request');
  };
  const token = (overrides = {}, key = privateKey) =>
    new SignJWT({
      iss: issuer,
      aud: 'authenticated',
      sub: subject,
      role: 'authenticated',
      aal: 'aal2',
      session_id: sessionId,
      is_anonymous: false,
      amr: [{ method: 'totp', timestamp: Math.floor(Date.now() / 1000) }],
      iat: Math.floor(Date.now() / 1000),
      exp: Math.floor(Date.now() / 1000) + 600,
      ...overrides,
    })
      .setProtectedHeader({ alg: 'ES256', kid: 'fixture-key' })
      .sign(key);
  const client = managedClient(
    origin,
    'sb_publishable_fictional_fixture',
    transport,
  );
  return { client, issuer, token, requests, jwk };
}
