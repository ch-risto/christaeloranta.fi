import type { Pool, PoolClient } from 'pg';
import { withTransaction } from '../db/transaction.ts';

export type Job = {
  id: string;
  kind: 'email' | 'stripe-reconcile' | 'maintenance';
  idempotency_key: string;
  payload: Record<string, unknown>;
  attempts: number;
  lease_token: string;
  first_attempt_at: Date;
};
export type JobHandler = (
  job: Job,
  signal: AbortSignal,
) => Promise<string | void>;
export class PermanentJobFailure extends Error {
  code: 'delivery_window_expired' | 'handler_missing';
  constructor(code: 'delivery_window_expired' | 'handler_missing') {
    super(code);
    this.code = code;
  }
}
export async function enqueue(
  db: PoolClient,
  kind: Job['kind'],
  key: string,
  payload: Record<string, unknown>,
  now = new Date(),
) {
  const result = await db.query(
    `INSERT INTO atelier.durable_jobs(kind,idempotency_key,payload,available_at)
    VALUES($1,$2,$3,$4) ON CONFLICT(idempotency_key) DO NOTHING RETURNING id`,
    [kind, key, payload, now],
  );
  if (result.rowCount) return String(result.rows[0].id);
  const prior = (
    await db.query(
      'SELECT id,kind=$2 AND payload=$3::jsonb AS same FROM atelier.durable_jobs WHERE idempotency_key=$1',
      [key, kind, payload],
    )
  ).rows[0];
  if (!prior?.same) throw new Error('Job idempotency conflict');
  return String(prior.id);
}
/** Future payment/domain application and its inbox marker must commit together. No external API calls here. */
export async function applyInbox(
  pool: Pool,
  job: Job,
  now: Date,
  operation: (db: PoolClient) => Promise<void>,
) {
  if (
    job.kind !== 'stripe-reconcile' ||
    typeof job.payload.eventId !== 'string'
  )
    throw new Error('Invalid inbox job');
  return withTransaction(pool, { kind: 'system' }, async (db) => {
    if (
      (await db.query('SELECT atelier.transactions_allowed() AS allowed'))
        .rows[0]?.allowed !== true
    )
      return undefined;
    const lease = await db.query(
      "SELECT id FROM atelier.durable_jobs WHERE id=$1 AND state='running' AND lease_token=$2 AND lease_until>$3 FOR UPDATE",
      [job.id, job.lease_token, now],
    );
    if (!lease.rowCount) return false;
    const event = await db.query(
      "SELECT applied_at FROM atelier.event_inbox WHERE provider='stripe-test' AND event_id=$1 FOR UPDATE",
      [job.payload.eventId],
    );
    if (!event.rowCount) throw new Error('Missing inbox receipt');
    if (!event.rows[0].applied_at) {
      await operation(db);
      await db.query(
        "UPDATE atelier.event_inbox SET applied_at=$2 WHERE provider='stripe-test' AND event_id=$1",
        [job.payload.eventId, now],
      );
    }
    await db.query(
      "UPDATE atelier.durable_jobs SET state='succeeded',lease_token=NULL,lease_until=NULL,failure_code=NULL WHERE id=$1",
      [job.id],
    );
    return true;
  });
}
export async function claim(
  pool: Pool,
  now: Date,
  leaseSeconds = 30,
  kinds: Job['kind'][] = ['email', 'stripe-reconcile', 'maintenance'],
): Promise<Job | undefined> {
  if (!Number.isInteger(leaseSeconds) || leaseSeconds < 1 || leaseSeconds > 300)
    throw new Error('Invalid lease');
  if (
    kinds.some(
      (kind) => !['email', 'stripe-reconcile', 'maintenance'].includes(kind),
    )
  )
    throw new Error('Invalid job kinds');
  return withTransaction(pool, { kind: 'system' }, async (db) => {
    if (
      (await db.query('SELECT atelier.transactions_allowed() AS allowed'))
        .rows[0]?.allowed !== true
    )
      return undefined;
    await db.query(
      `WITH expired AS (SELECT id FROM atelier.durable_jobs WHERE state='running' AND lease_until <= $1 AND attempts>=max_attempts ORDER BY id FOR UPDATE SKIP LOCKED LIMIT 10)
      UPDATE atelier.durable_jobs SET state='dead',lease_token=NULL,lease_until=NULL,failure_code='attempt_limit' WHERE id IN (SELECT id FROM expired)`,
      [now],
    );
    const result = await db.query<Job>(
      `WITH chosen AS (
      SELECT id FROM atelier.durable_jobs WHERE kind=ANY($3::text[]) AND attempts<max_attempts AND
        ((state='pending' AND available_at<=$1) OR (state='running' AND lease_until<=$1))
      ORDER BY available_at,id FOR UPDATE SKIP LOCKED LIMIT 1)
      UPDATE atelier.durable_jobs SET state='running',attempts=attempts+1,
        first_attempt_at=COALESCE(first_attempt_at,$1),lease_token=gen_random_uuid(),lease_until=$1+make_interval(secs=>$2)
      WHERE id IN (SELECT id FROM chosen) RETURNING *`,
      [now, leaseSeconds, kinds],
    );
    return result.rows[0];
  });
}
export async function finish(
  pool: Pool,
  job: Job,
  now: Date,
  reference?: string,
) {
  return withTransaction(
    pool,
    { kind: 'system' },
    async (db) =>
      (
        await db.query(
          `UPDATE atelier.durable_jobs
    SET state='succeeded',provider_reference=$4,lease_token=NULL,lease_until=NULL,failure_code=NULL
    WHERE id=$1 AND state='running' AND lease_token=$2 AND lease_until>$3`,
          [job.id, job.lease_token, now, reference ?? null],
        )
      ).rowCount === 1,
  );
}
async function retry(
  pool: Pool,
  job: Job,
  now: Date,
  permanent?: PermanentJobFailure,
) {
  return withTransaction(pool, { kind: 'system' }, (db) =>
    db.query(
      `UPDATE atelier.durable_jobs
    SET state=CASE WHEN $4::text IS NOT NULL OR attempts>=max_attempts THEN 'dead' ELSE 'pending' END,
      failure_code=COALESCE($4,CASE WHEN attempts>=max_attempts THEN 'attempt_limit' ELSE 'handler_failed' END),
      available_at=$3+make_interval(secs=>LEAST(3600,power(2,attempts)::integer)),lease_token=NULL,lease_until=NULL
    WHERE id=$1 AND state='running' AND lease_token=$2 AND lease_until>$3`,
      [job.id, job.lease_token, now, permanent?.code ?? null],
    ),
  );
}
/** Durable claim/ack surrounds (and never holds locks during) bounded external work. */
export async function drain(
  pool: Pool,
  handlers: Partial<Record<Job['kind'], JobHandler>>,
  options: { batch: number; timeoutMs: number; clock?: () => Date },
) {
  const { batch, timeoutMs } = options;
  const clock = options.clock ?? (() => new Date());
  if (
    !Number.isInteger(batch) ||
    batch < 1 ||
    batch > 10 ||
    !Number.isInteger(timeoutMs) ||
    timeoutMs < 1 ||
    timeoutMs > 10000
  )
    throw new Error('Invalid job limits');
  let processed = 0;
  for (let i = 0; i < batch; i++) {
    const job = await claim(
      pool,
      clock(),
      30,
      Object.keys(handlers) as Job['kind'][],
    );
    if (!job) break;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const abort = new AbortController();
    try {
      const handler = handlers[job.kind];
      if (!handler) throw new PermanentJobFailure('handler_missing');
      const result = await Promise.race([
        handler(job, abort.signal),
        new Promise<never>((_, reject) => {
          timer = setTimeout(() => {
            abort.abort();
            reject(new Error('Job timeout'));
          }, timeoutMs);
        }),
      ]);
      await finish(pool, job, clock(), result ?? undefined);
    } catch (error) {
      await retry(
        pool,
        job,
        clock(),
        error instanceof PermanentJobFailure ? error : undefined,
      );
    } finally {
      if (timer) clearTimeout(timer);
      abort.abort();
    }
    processed++;
  }
  await withTransaction(pool, { kind: 'system' }, (db) =>
    db.query(
      `INSERT INTO atelier.job_heartbeat(name,completed_at) VALUES('scheduled',$1)
    ON CONFLICT(name) DO UPDATE SET completed_at=EXCLUDED.completed_at`,
      [clock()],
    ),
  );
  return processed;
}
export async function health(pool: Pool, now = new Date()) {
  return withTransaction(pool, { kind: 'system' }, async (db) => {
    const { rows } = await db.query(
      `SELECT (SELECT completed_at FROM atelier.job_heartbeat WHERE name='scheduled') AS heartbeat,
      count(*) FILTER(WHERE state='dead')::integer AS dead,
      count(*) FILTER(WHERE state='quarantined')::integer AS quarantined,
      (SELECT recovery_required FROM atelier.foundation_state WHERE id=true) AS recovery_required,
      count(*) FILTER(WHERE state='running' AND lease_until<=$1)::integer AS stale,
      min(available_at) FILTER(WHERE state='pending') AS oldest
      FROM atelier.durable_jobs`,
      [now],
    );
    const heartbeat = rows[0].heartbeat as Date | null;
    const pendingAge = rows[0].oldest
      ? Math.max(
          0,
          Math.floor((now.getTime() - rows[0].oldest.getTime()) / 1000),
        )
      : 0;
    return {
      ok:
        !!heartbeat &&
        now.getTime() - heartbeat.getTime() >= -30000 &&
        now.getTime() - heartbeat.getTime() <= 600000 &&
        rows[0].dead === 0 &&
        rows[0].stale === 0 &&
        pendingAge <= 600 &&
        !rows[0].recovery_required &&
        rows[0].quarantined === 0,
      heartbeatAgeSeconds: heartbeat
        ? Math.max(0, Math.floor((now.getTime() - heartbeat.getTime()) / 1000))
        : null,
      dead: Number(rows[0].dead),
      stale: Number(rows[0].stale),
      quarantined: Number(rows[0].quarantined),
      recoveryRequired: !!rows[0].recovery_required,
      oldestPendingAgeSeconds: pendingAge,
    };
  });
}
