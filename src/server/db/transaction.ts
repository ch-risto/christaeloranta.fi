import type { Pool, PoolClient } from 'pg';

export type DatabaseActor =
  { kind: 'anonymous' } | { kind: 'admin'; subject: string; assurance: 'aal2' };

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Internal context must come from verified server authentication, never HTTP claims. */
export async function withTransaction<T>(
  pool: Pool,
  actor: DatabaseActor,
  operation: (client: PoolClient) => Promise<T>,
): Promise<T> {
  if (
    actor.kind !== 'anonymous' &&
    (actor.kind !== 'admin' ||
      actor.assurance !== 'aal2' ||
      !uuid.test(actor.subject))
  ) {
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
      `SELECT rolname = 'atelier_runtime' AND NOT rolsuper AND NOT rolbypassrls
              AND NOT rolcreaterole AND NOT rolcreatedb AND NOT rolinherit AS safe
       FROM pg_roles WHERE rolname = current_user`,
    );
    if (role.rows[0]?.safe !== true)
      throw new Error('Unsafe database runtime role');
    await client.query(
      `SELECT set_config('statement_timeout', '5000', true),
              set_config('lock_timeout', '2000', true),
              set_config('idle_in_transaction_session_timeout', '10000', true),
              set_config('atelier.actor_kind', $1, true),
              set_config('atelier.subject', $2, true),
              set_config('atelier.assurance', $3, true)`,
      [
        actor.kind,
        actor.kind === 'admin' ? actor.subject : '',
        actor.kind === 'admin' ? actor.assurance : '',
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
