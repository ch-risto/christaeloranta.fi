import type { Pool, PoolClient } from 'pg';

export type DatabaseActor =
  | { kind: 'anonymous' }
  | { kind: 'system' }
  | {
      kind: 'admin';
      subject: string;
      assurance: 'aal2';
      sessionId?: string;
      expiresAt?: number;
      mfaAt?: number;
    }
  | { kind: 'resource'; resourceId: string; sessionHash: string };

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Internal context must come from verified server authentication, never HTTP claims. */
export async function withTransaction<T>(
  pool: Pool,
  actor: DatabaseActor,
  operation: (client: PoolClient) => Promise<T>,
): Promise<T> {
  const valid =
    actor.kind === 'anonymous' ||
    actor.kind === 'system' ||
    (actor.kind === 'admin' &&
      actor.assurance === 'aal2' &&
      uuid.test(actor.subject) &&
      (actor.sessionId === undefined || uuid.test(actor.sessionId)) &&
      (actor.expiresAt === undefined ||
        (Number.isSafeInteger(actor.expiresAt) && actor.expiresAt > 0)) &&
      (actor.mfaAt === undefined ||
        (Number.isSafeInteger(actor.mfaAt) && actor.mfaAt > 0))) ||
    (actor.kind === 'resource' &&
      uuid.test(actor.resourceId) &&
      /^[a-f0-9]{64}$/.test(actor.sessionHash));
  if (!valid) {
    throw new Error('Invalid database actor');
  }
  const client = await pool.connect();
  let discard = false;
  const connectionError = () => {
    discard = true;
  };
  client.on('error', connectionError);
  try {
    await client.query('BEGIN');
    const role = await client.query<{ safe: boolean }>(
      `SELECT rolname = $1 AND NOT rolsuper AND NOT rolbypassrls
              AND NOT rolcreaterole AND NOT rolcreatedb AND NOT rolinherit AS safe
       FROM pg_roles WHERE rolname = current_user`,
      [actor.kind === 'system' ? 'atelier_jobs' : 'atelier_runtime'],
    );
    if (role.rows[0]?.safe !== true)
      throw new Error('Unsafe database runtime role');
    await client.query(
      `SELECT set_config('statement_timeout', '5000', true),
              set_config('lock_timeout', '2000', true),
              set_config('idle_in_transaction_session_timeout', '10000', true),
              set_config('atelier.actor_kind', $1, true),
              set_config('atelier.subject', $2, true),
              set_config('atelier.assurance', $3, true),
              set_config('atelier.session_id', $4, true),
              set_config('atelier.jwt_exp', $5, true),
              set_config('atelier.resource_id', $6, true),
              set_config('atelier.session_hash', $7, true),
              set_config('atelier.mfa_at', $8, true)`,
      [
        actor.kind,
        actor.kind === 'admin' ? actor.subject : '',
        actor.kind === 'admin' ? actor.assurance : '',
        actor.kind === 'admin' ? (actor.sessionId ?? '') : '',
        actor.kind === 'admin' ? String(actor.expiresAt ?? 0) : '0',
        actor.kind === 'resource' ? actor.resourceId : '',
        actor.kind === 'resource' ? actor.sessionHash : '',
        actor.kind === 'admin' ? String(actor.mfaAt ?? 0) : '0',
      ],
    );
    const result = await operation(client);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    try {
      await client.query('ROLLBACK');
    } catch {
      discard = true;
    }
    throw error;
  } finally {
    // A connection with uncertain transaction state must never return to the pool.
    client.release(discard);
    client.removeListener('error', connectionError);
  }
}
