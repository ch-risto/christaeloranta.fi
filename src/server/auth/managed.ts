import { createClient, type SupabaseClient } from '@supabase/supabase-js';

export class AccessDenied extends Error {
  constructor() {
    super('Access denied');
    this.name = 'AccessDenied';
  }
}
export type AdminIdentity = {
  kind: 'admin';
  subject: string;
  assurance: 'aal2';
  sessionId: string;
  expiresAt: number;
  mfaAt: number;
};
const uuid = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;

/** Official managed Auth client; no password hashes, TOTP storage, or persistent SDK session. */
export function managedClient(
  url: string,
  publishableKey: string,
  transport: typeof fetch = fetch,
): SupabaseClient {
  const origin = new URL(url);
  if (
    origin.protocol !== 'https:' ||
    origin.href !== origin.origin + '/' ||
    !publishableKey.startsWith('sb_publishable_')
  ) {
    throw new Error('Invalid managed Auth configuration');
  }
  return createClient(origin.origin, publishableKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
    global: {
      fetch: async (input, init) => {
        const target = new URL(
          input instanceof Request ? input.url : String(input),
        );
        if (target.origin !== origin.origin) throw new AccessDenied();
        return transport(input, {
          ...init,
          redirect: 'error',
          signal: AbortSignal.any([
            ...(init?.signal ? [init.signal] : []),
            AbortSignal.timeout(5000),
          ]),
        });
      },
    },
  });
}

/** Signature/JWKS verification is delegated to the maintained provider SDK. */
export async function verifyAdminToken(
  client: SupabaseClient,
  issuer: string,
  token: string,
  now = Date.now(),
): Promise<AdminIdentity> {
  try {
    if (!token || token.length > 16000) throw new AccessDenied();
    const { data, error } = await client.auth.getClaims(token);
    const c = data?.claims;
    const totp = Array.isArray(c?.amr)
      ? c.amr.flatMap((a) =>
          typeof a === 'object' &&
          a !== null &&
          a.method === 'totp' &&
          Number.isSafeInteger(a.timestamp)
            ? [a.timestamp]
            : [],
        )
      : [];
    const mfaAt = Math.max(0, ...totp);
    if (
      error ||
      !c ||
      !['ES256', 'RS256'].includes(data.header.alg) ||
      c.iss !== issuer ||
      (c.aud !== 'authenticated' &&
        !(
          Array.isArray(c.aud) &&
          c.aud.length === 1 &&
          c.aud[0] === 'authenticated'
        )) ||
      c.role !== 'authenticated' ||
      c.aal !== 'aal2' ||
      c.is_anonymous !== false ||
      !uuid.test(c.sub) ||
      !uuid.test(String(c.session_id)) ||
      !Number.isSafeInteger(c.exp) ||
      !Number.isSafeInteger(c.iat) ||
      c.exp * 1000 <= now ||
      c.iat * 1000 > now + 30000 ||
      c.iat >= c.exp ||
      (c.nbf !== undefined &&
        (!Number.isSafeInteger(c.nbf) || Number(c.nbf) * 1000 > now)) ||
      !mfaAt ||
      mfaAt * 1000 > now + 30000
    )
      throw new AccessDenied();
    const user = await client.auth.getUser(token);
    if (user.error || user.data.user?.id.toLowerCase() !== c.sub.toLowerCase())
      throw new AccessDenied();
    return {
      kind: 'admin',
      subject: c.sub.toLowerCase(),
      assurance: 'aal2',
      sessionId: String(c.session_id).toLowerCase(),
      expiresAt: c.exp,
      mfaAt,
    };
  } catch {
    throw new AccessDenied();
  }
}

/** Use only on the protected setup/login path; never persist or log the returned QR/secret. */
export async function beginTotp(client: SupabaseClient) {
  const { data, error } = await client.auth.mfa.enroll({
    factorType: 'totp',
    friendlyName: 'Atelier',
  });
  if (error || !data) throw new AccessDenied();
  return data;
}
export async function verifyTotp(
  client: SupabaseClient,
  factorId: string,
  code: string,
) {
  if (!uuid.test(factorId) || !/^\d{6}$/.test(code)) throw new AccessDenied();
  const challenge = await client.auth.mfa.challenge({ factorId });
  if (challenge.error || !challenge.data) throw new AccessDenied();
  const verified = await client.auth.mfa.verify({
    factorId,
    challengeId: challenge.data.id,
    code,
  });
  if (verified.error || !verified.data) throw new AccessDenied();
  return verified.data;
}
