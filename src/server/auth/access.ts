import type { Pool, PoolClient } from 'pg';
import type { SupabaseClient } from '@supabase/supabase-js';
import { withTransaction } from '../db/transaction.ts';
import { AccessDenied, verifyAdminToken } from './managed.ts';

export const privateHeaders = {
  'Cache-Control': 'private, no-store',
  'Referrer-Policy': 'no-referrer',
  'X-Robots-Tag': 'noindex, nofollow',
  'Cross-Origin-Resource-Policy': 'same-origin',
};
export function privateCookieValue(
  request: Request,
  name: '__Host-atelier-resource' | '__Host-atelier-csrf',
) {
  const values = (request.headers.get('cookie') ?? '')
    .split(';')
    .map((part) => part.trim())
    .filter((part) => part.startsWith(name + '='));
  if (values.length !== 1) throw new AccessDenied();
  const value = values[0].slice(name.length + 1);
  if (!/^[A-Za-z0-9_-]{43}$/.test(value)) throw new AccessDenied();
  return value;
}
export function requirePost(
  request: Request,
  origin: string,
  csrfValue: string,
) {
  const csrfCookie = privateCookieValue(request, '__Host-atelier-csrf');
  if (
    request.method !== 'POST' ||
    request.headers.get('origin') !== new URL(origin).origin ||
    !/^[A-Za-z0-9_-]{43}$/.test(csrfCookie) ||
    csrfCookie !== csrfValue
  )
    throw new AccessDenied();
}
export function privateCookie(
  name: '__Host-atelier-resource' | '__Host-atelier-csrf',
  value: string,
  maxAge: number,
) {
  if (
    !/^[A-Za-z0-9_-]{43}$/.test(value) ||
    !Number.isSafeInteger(maxAge) ||
    maxAge <= 0
  )
    throw new AccessDenied();
  return `${name}=${value}; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age=${maxAge}`;
}
export function randomToken() {
  return btoa(
    String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32))),
  )
    .replaceAll('+', '-')
    .replaceAll('/', '_')
    .replaceAll('=', '');
}
export async function tokenHash(token: string) {
  if (!/^[A-Za-z0-9_-]{43}$/.test(token)) throw new AccessDenied();
  const hash = new Uint8Array(
    await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token)),
  );
  return Array.from(hash, (byte) => byte.toString(16).padStart(2, '0')).join(
    '',
  );
}
type ManagedConfig = { client: SupabaseClient; issuer: string };
export async function withAdmin<T>(
  pool: Pool,
  auth: ManagedConfig,
  token: string,
  operation: (client: PoolClient) => Promise<T>,
) {
  const actor = await verifyAdminToken(auth.client, auth.issuer, token);
  return withTransaction(pool, actor, async (db) => {
    if (
      (await db.query('SELECT atelier.touch_admin_session() AS allowed'))
        .rows[0]?.allowed !== true
    )
      throw new AccessDenied();
    return operation(db);
  });
}
/** Invoke after managed login/TOTP verification. A revoked provider-session ID is never overwritten. */
export async function activateAdmin(
  pool: Pool,
  auth: ManagedConfig,
  token: string,
  lifetimeSeconds: number,
  idleSeconds: number,
  mfaFreshnessSeconds: number,
) {
  if (
    ![lifetimeSeconds, idleSeconds, mfaFreshnessSeconds].every(
      (n) => Number.isSafeInteger(n) && n > 0 && n <= 2147483647,
    )
  )
    throw new AccessDenied();
  const actor = await verifyAdminToken(auth.client, auth.issuer, token);
  return withTransaction(pool, actor, async (db) => {
    if (
      (
        await db.query(
          'SELECT atelier.activate_admin_session($1,$2,$3) AS allowed',
          [lifetimeSeconds, idleSeconds, mfaFreshnessSeconds],
        )
      ).rows[0]?.allowed !== true
    )
      throw new AccessDenied();
    await db.query(
      'INSERT INTO atelier.audit_events(actor_subject,action,resource_id) VALUES($1,$2,$3)',
      [actor.subject, 'admin.session.activate', actor.sessionId],
    );
  });
}
export async function revokeAdminSession(
  pool: Pool,
  auth: ManagedConfig,
  token: string,
) {
  return withAdmin(pool, auth, token, async (db) => {
    await db.query(
      "INSERT INTO atelier.audit_events(actor_subject,action,resource_id) VALUES(current_setting('atelier.subject')::uuid,'admin.session.revoke',current_setting('atelier.session_id')::uuid)",
    );
    return db.query(
      "UPDATE atelier.admin_sessions SET revoked_at=clock_timestamp() WHERE provider_session_id::text=current_setting('atelier.session_id')",
    );
  });
}
export async function issueResourceLink(
  pool: Pool,
  auth: ManagedConfig,
  token: string,
  resourceId: string,
  permissions: ('read' | 'upload')[],
  expiresAt: Date,
) {
  const link = randomToken();
  const hash = await tokenHash(link);
  await withAdmin(pool, auth, token, async (db) => {
    await db.query('SELECT atelier.issue_resource_grant($1,$2,$3,$4)', [
      resourceId,
      hash,
      permissions,
      expiresAt,
    ]);
    await db.query(
      "INSERT INTO atelier.audit_events(actor_subject,action,resource_id) VALUES(current_setting('atelier.subject')::uuid,'access.resource.issue',$1)",
      [resourceId],
    );
  });
  return link;
}
export async function revokeResourceAccess(
  pool: Pool,
  auth: ManagedConfig,
  token: string,
  resourceId: string,
) {
  return withAdmin(pool, auth, token, async (db) => {
    if (
      (
        await db.query('SELECT atelier.revoke_resource_access($1) AS revoked', [
          resourceId,
        ])
      ).rows[0]?.revoked !== true
    )
      throw new AccessDenied();
  });
}
export async function exchangeResourceLink(
  pool: Pool,
  request: Request,
  origin: string,
  csrfValue: string,
  link: string,
  expiresAt: Date,
) {
  requirePost(request, origin, csrfValue); // GET/HEAD never consume an email link.
  const session = randomToken();
  const [linkHash, sessionHash] = await Promise.all([
    tokenHash(link),
    tokenHash(session),
  ]);
  const resourceId = await withTransaction(
    pool,
    { kind: 'anonymous' },
    async (db) =>
      (
        await db.query(
          'SELECT atelier.exchange_resource_grant($1,$2,$3) AS resource',
          [linkHash, sessionHash, expiresAt],
        )
      ).rows[0]?.resource,
  );
  if (!resourceId) throw new AccessDenied();
  return { resourceId: String(resourceId), session };
}
export async function withResource<T>(
  pool: Pool,
  session: string,
  resourceId: string,
  permission: 'read' | 'upload',
  operation: (db: PoolClient) => Promise<T>,
) {
  return withTransaction(
    pool,
    { kind: 'resource', resourceId, sessionHash: await tokenHash(session) },
    async (db) => {
      if (
        (
          await db.query(
            'SELECT atelier.authorized_resource($1,$2) AS allowed',
            [resourceId, permission],
          )
        ).rows[0]?.allowed !== true
      )
        throw new AccessDenied();
      return operation(db);
    },
  );
}
