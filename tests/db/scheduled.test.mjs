import assert from 'node:assert/strict';
import test from 'node:test';
import { createTestCluster } from './cluster.mjs';
import { foundation } from './setup.mjs';
import {
  scheduledFoundation,
  foundationFetch,
} from '../../src/server/foundation.ts';
import { withTransaction } from '../../src/server/db/transaction.ts';
import { enqueue } from '../../src/server/events/jobs.ts';

test(
  'scheduled entry writes a heartbeat without consuming a closed email integration',
  { timeout: 240000 },
  async (t) => {
    const cluster = await createTestCluster();
    t.after(() => cluster.close());
    const { jobs, maintenance } = await foundation(cluster);
    const c = cluster.connection;
    const binding = {
      connectionString: `postgresql://atelier_jobs:fictional-test-only@127.0.0.1:${c.port}/${c.database}?sslmode=disable&options=`,
    };
    const env = { ATELIER_MODE: 'protected-test', HYPERDRIVE_JOBS: binding };
    await withTransaction(jobs, { kind: 'system' }, (db) =>
      enqueue(db, 'email', 'closed-provider', {
        subject: 'Fictional',
        text: 'Fictional',
      }),
    );
    assert.equal(
      (
        await foundationFetch(
          new Request('https://local.invalid/__foundation/health'),
          env,
        )
      ).status,
      503,
    );
    assert.equal(await scheduledFoundation(env), 0);
    assert.equal(
      (
        await maintenance.query(
          'SELECT state,attempts FROM atelier.durable_jobs',
        )
      ).rows[0].state,
      'pending',
    );
    assert.equal(
      (await maintenance.query('SELECT attempts FROM atelier.durable_jobs'))
        .rows[0].attempts,
      0,
    );
    assert.equal(
      (
        await foundationFetch(
          new Request('https://local.invalid/__foundation/health'),
          env,
        )
      ).status,
      200,
    );
  },
);
