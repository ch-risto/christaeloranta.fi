import assert from 'node:assert/strict';
import { cp, mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import test from 'node:test';
import { migrate } from '../../scripts/migrate.mjs';
import { withTransaction } from '../../src/server/db/transaction.ts';
import { createTestCluster } from './cluster.mjs';

const first = '10000000-0000-0000-0000-000000000001';
const second = '10000000-0000-0000-0000-000000000002';
const absent = '10000000-0000-0000-0000-000000000003';
const resource = '20000000-0000-0000-0000-000000000001';
const adminActor = (subject) => ({ kind: 'admin', subject, assurance: 'aal2' });
const insert = (client, subject) =>
  client.query(
    'INSERT INTO atelier.audit_events(actor_subject, action, resource_id) VALUES ($1, $2, $3)',
    [subject, 'fixture.created', resource],
  );

test('real PostgreSQL foundation', { timeout: 240000 }, async (t) => {
  const cluster = await createTestCluster();
  t.after(() => cluster.close());
  t.diagnostic(cluster.version);
  const owner = cluster.pool('atelier_migrator');
  const maintenance = cluster.pool('atelier_test_admin');
  const runtime = cluster.pool('atelier_runtime');
  // Force reuse of the same physical connection for leak/rollback tests.
  runtime.options.max = 1;
  // Keep the accepted first migration's regression suite independent of later upgrades.
  const baseline = path.join(cluster.root, 'baseline');
  await mkdir(baseline);
  await cp(
    'migrations/0001_identity_audit.sql',
    path.join(baseline, '0001_identity_audit.sql'),
  );

  await t.test(
    'fresh migration, repeatability and restricted runtime role',
    async () => {
      assert.equal(await migrate(owner, baseline), 1);
      assert.equal(await migrate(owner, baseline), 0);
      const { rows } = await runtime.query(
        'SELECT rolsuper, rolbypassrls, rolcreaterole, rolcreatedb FROM pg_roles WHERE rolname=current_user',
      );
      assert.deepEqual(rows[0], {
        rolsuper: false,
        rolbypassrls: false,
        rolcreaterole: false,
        rolcreatedb: false,
      });
      await maintenance.query(
        'INSERT INTO atelier.admin_memberships(subject) VALUES ($1), ($2)',
        [first, second],
      );
      await assert.rejects(
        withTransaction(owner, { kind: 'anonymous' }, async () => {}),
        /Unsafe database runtime role/,
      );
    },
  );

  await t.test(
    'missing identity and inactive membership fail closed',
    async () => {
      for (const actor of [{ kind: 'anonymous' }, adminActor(absent)]) {
        await withTransaction(runtime, actor, async (client) => {
          assert.equal(
            (await client.query('SELECT * FROM atelier.audit_events')).rowCount,
            0,
          );
        });
        await assert.rejects(
          withTransaction(runtime, actor, (client) => insert(client, first)),
          { code: '42501' },
        );
      }
      await assert.rejects(
        withTransaction(
          runtime,
          { kind: 'admin', subject: first, assurance: 'aal1' },
          async () => {},
        ),
        /Invalid database actor/,
      );
      await assert.rejects(
        withTransaction(
          runtime,
          { kind: 'admin', subject: 'invalid', assurance: 'aal2' },
          async () => {},
        ),
        /Invalid database actor/,
      );
    },
  );

  await t.test(
    'authorized transaction commits; forged audit subject is denied',
    async () => {
      await withTransaction(runtime, adminActor(first), (client) =>
        insert(client, first),
      );
      assert.equal(
        (await maintenance.query('SELECT * FROM atelier.audit_events'))
          .rowCount,
        1,
      );
      await assert.rejects(
        withTransaction(runtime, adminActor(first), (client) =>
          insert(client, second),
        ),
        { code: '42501' },
      );
    },
  );

  await t.test(
    'rollback is atomic and pooled context clears after success and failure',
    async () => {
      await assert.rejects(
        withTransaction(runtime, adminActor(first), async (client) => {
          await insert(client, first);
          await client.query('SELECT 1 / 0');
        }),
        { code: '22012' },
      );
      assert.equal(
        (await maintenance.query('SELECT * FROM atelier.audit_events'))
          .rowCount,
        1,
      );
      assert.equal(
        (await runtime.query('SELECT * FROM atelier.audit_events')).rowCount,
        0,
      );
      const { rows } = await runtime.query(
        "SELECT current_setting('atelier.subject', true) AS subject",
      );
      assert.ok(rows[0].subject === '' || rows[0].subject === null);
      await withTransaction(runtime, adminActor(second), async (client) => {
        assert.deepEqual(
          (
            await client.query('SELECT subject FROM atelier.admin_memberships')
          ).rows.map((row) => row.subject),
          [second],
        );
      });
      assert.equal(
        (await runtime.query('SELECT * FROM atelier.admin_memberships'))
          .rowCount,
        0,
      );
    },
  );

  await t.test(
    'runtime cannot grant membership, edit audit history, truncate or assume owner',
    async () => {
      for (const sql of [
        'DELETE FROM atelier.audit_events',
        'TRUNCATE atelier.audit_events',
        'UPDATE atelier.admin_memberships SET revoked_at=NULL',
        'SELECT * FROM atelier_migrations.applied',
        'SET ROLE atelier_migrator',
      ])
        await assert.rejects(
          withTransaction(runtime, adminActor(first), (client) =>
            client.query(sql),
          ),
          { code: '42501' },
        );
    },
  );

  await t.test(
    'revocation applies to the next operation without recreating the pool',
    async () => {
      await maintenance.query(
        'UPDATE atelier.admin_memberships SET revoked_at=clock_timestamp() WHERE subject=$1',
        [first],
      );
      await assert.rejects(
        withTransaction(runtime, adminActor(first), (client) =>
          insert(client, first),
        ),
        { code: '42501' },
      );
      await withTransaction(runtime, adminActor(first), async (client) => {
        assert.equal(
          (await client.query('SELECT * FROM atelier.audit_events')).rowCount,
          0,
        );
      });
    },
  );

  await t.test(
    'concurrent connections retain distinct transaction-local contexts',
    async () => {
      const concurrent = cluster.pool('atelier_runtime');
      const values = await Promise.all(
        [first, second].map((subject) =>
          withTransaction(concurrent, adminActor(subject), async (client) => {
            await client.query('SELECT pg_sleep(0.03)');
            return (
              await client.query(
                'SELECT subject FROM atelier.admin_memberships',
              )
            ).rows.map((row) => row.subject);
          }),
        ),
      );
      assert.deepEqual(values, [[first], [second]]);
    },
  );

  await t.test(
    'changed historical migration is rejected and failed DDL is rolled back with its ledger',
    async () => {
      const directory = path.join(cluster.root, 'migrations');
      await mkdir(directory);
      await cp(
        'migrations/0001_identity_audit.sql',
        path.join(directory, '0001_identity_audit.sql'),
      );
      await writeFile(
        path.join(directory, '0002_failure.sql'),
        'CREATE TABLE atelier.must_rollback(id integer); SELECT 1 / 0;',
      );
      await assert.rejects(migrate(owner, directory), { code: '22012' });
      assert.equal(
        (
          await maintenance.query(
            "SELECT to_regclass('atelier.must_rollback') AS relation",
          )
        ).rows[0].relation,
        null,
      );
      assert.equal(
        (await owner.query('SELECT * FROM atelier_migrations.applied'))
          .rowCount,
        1,
      );
      await writeFile(
        path.join(directory, '0001_identity_audit.sql'),
        '-- changed history',
      );
      await assert.rejects(migrate(owner, directory), /history differs/);
    },
  );

  await t.test(
    'broken connection is discarded and the next transaction can recover',
    async () => {
      await assert.rejects(
        withTransaction(runtime, adminActor(second), async (client) => {
          const { rows } = await client.query('SELECT pg_backend_pid() AS pid');
          await maintenance.query('SELECT pg_terminate_backend($1)', [
            rows[0].pid,
          ]);
          await client.query('SELECT 1');
        }),
      );
      await withTransaction(runtime, adminActor(second), async (client) => {
        assert.equal(
          (await client.query('SELECT 1 AS value')).rows[0].value,
          1,
        );
      });
    },
  );
});
