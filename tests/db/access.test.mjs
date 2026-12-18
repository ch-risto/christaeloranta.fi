import assert from 'node:assert/strict';
import { cp, mkdir } from 'node:fs/promises';
import path from 'node:path';
import test from 'node:test';
import { migrate } from '../../scripts/migrate.mjs';
import { withTransaction } from '../../src/server/db/transaction.ts';
import {
  activateAdmin,
  withAdmin,
  revokeAdminSession,
  revokeResourceAccess,
  issueResourceLink,
  exchangeResourceLink,
  withResource,
  randomToken,
  tokenHash,
} from '../../src/server/auth/access.ts';
import { AccessDenied } from '../../src/server/auth/managed.ts';
import { identityFixture, subject, sessionId } from '../auth-fixture.mjs';
import { createTestCluster } from './cluster.mjs';

const resource = '20000000-0000-0000-0000-000000000001';
const other = '20000000-0000-0000-0000-000000000002';
test(
  'revocable managed and resource authorization on PostgreSQL (provider table is fictional)',
  { timeout: 240000 },
  async (t) => {
    const cluster = await createTestCluster();
    t.after(() => cluster.close());
    const owner = cluster.pool('atelier_migrator'),
      maintenance = cluster.pool('atelier_test_admin'),
      runtime = cluster.pool('atelier_runtime');
    const f = await identityFixture();
    const auth = { client: f.client, issuer: f.issuer };
    const jwt = await f.token();
    // Only test setup creates a stand-in. Real activation must use Supabase's existing table.
    await maintenance.query(`CREATE SCHEMA auth; CREATE TABLE auth.sessions(id uuid PRIMARY KEY,user_id uuid NOT NULL,created_at timestamptz NOT NULL DEFAULT clock_timestamp());
    GRANT USAGE ON SCHEMA auth TO atelier_migrator;
    GRANT SELECT(id,user_id,created_at) ON auth.sessions TO atelier_migrator`);
    const baseline = path.join(cluster.root, 'baseline');
    await mkdir(baseline);
    await cp(
      'migrations/0001_identity_audit.sql',
      path.join(baseline, '0001_identity_audit.sql'),
    );
    await migrate(owner, baseline);
    await migrate(owner);
    assert.equal(await migrate(owner), 0);
    await maintenance.query(
      'INSERT INTO atelier.admin_memberships(subject) VALUES ($1)',
      [subject],
    );
    await maintenance.query(
      'INSERT INTO auth.sessions(id,user_id) VALUES ($1,$2)',
      [sessionId, subject],
    );
    await maintenance.query(
      'INSERT INTO atelier.protected_resources(id) VALUES ($1),($2)',
      [resource, other],
    );
    await maintenance.query(`CREATE TABLE atelier.fixture_documents(resource_id uuid PRIMARY KEY, body text NOT NULL);
    INSERT INTO atelier.fixture_documents VALUES ('${resource}','fictional first'),('${other}','fictional second');
    ALTER TABLE atelier.fixture_documents ENABLE ROW LEVEL SECURITY; ALTER TABLE atelier.fixture_documents FORCE ROW LEVEL SECURITY;
    CREATE POLICY scoped ON atelier.fixture_documents TO atelier_runtime USING(atelier.authorized_resource(resource_id,'read'));
    GRANT SELECT ON atelier.fixture_documents TO atelier_runtime`);

    await t.test(
      'verified JWT needs live app-session activation; signed AAL1 never activates',
      async () => {
        await assert.rejects(
          withAdmin(runtime, auth, jwt, async () => {}),
          AccessDenied,
        );
        await assert.rejects(
          activateAdmin(
            runtime,
            auth,
            await f.token({ aal: 'aal1' }),
            600,
            300,
            60,
          ),
          AccessDenied,
        );
        await activateAdmin(runtime, auth, jwt, 600, 300, 60);
        await withAdmin(runtime, auth, jwt, (db) =>
          db.query(
            'INSERT INTO atelier.audit_events(actor_subject,action,resource_id) VALUES ($1,$2,$3)',
            [subject, 'fixture.authenticated', resource],
          ),
        );
        await assert.rejects(
          withTransaction(
            runtime,
            { kind: 'admin', subject, assurance: 'aal2' },
            (db) =>
              db.query(
                'INSERT INTO atelier.audit_events(actor_subject,action,resource_id) VALUES ($1,$2,$3)',
                [subject, 'fixture.denied', resource],
              ),
          ),
          { code: '42501' },
        );
      },
    );
    await t.test(
      'GET/HEAD scanners do not consume; one confirming POST exchanges the scoped link',
      async () => {
        const link = await issueResourceLink(
          runtime,
          auth,
          jwt,
          resource,
          ['read'],
          new Date(Date.now() + 600000),
        );
        const csrf = randomToken();
        const exchange = (method) =>
          exchangeResourceLink(
            runtime,
            new Request('https://local.invalid', {
              method,
              headers: {
                origin: 'https://local.invalid',
                cookie: '__Host-atelier-csrf=' + csrf,
              },
            }),
            'https://local.invalid',
            csrf,
            link,
            new Date(Date.now() + 300000),
          );
        for (const method of ['GET', 'HEAD'])
          await assert.rejects(exchange(method), AccessDenied);
        const results = await Promise.allSettled([
          exchange('POST'),
          exchange('POST'),
        ]);
        assert.equal(results.filter((r) => r.status === 'fulfilled').length, 1);
        const result = results.find((r) => r.status === 'fulfilled').value;
        assert.equal(result.resourceId, resource);
        await withResource(
          runtime,
          result.session,
          resource,
          'read',
          async (db) => {
            assert.deepEqual(
              (
                await db.query(
                  'SELECT resource_id FROM atelier.fixture_documents',
                )
              ).rows.map((r) => r.resource_id),
              [resource],
            );
            assert.equal(
              (
                await db.query(
                  'SELECT * FROM atelier.fixture_documents WHERE resource_id=$1',
                  [other],
                )
              ).rowCount,
              0,
            );
          },
        );
        await assert.rejects(
          withResource(runtime, result.session, other, 'read', async () => {}),
          AccessDenied,
        );
        await assert.rejects(
          withResource(
            runtime,
            result.session,
            resource,
            'upload',
            async () => {},
          ),
          AccessDenied,
        );
        assert.equal(
          (
            await maintenance.query(
              'SELECT token_hash FROM atelier.access_grants WHERE token_hash=$1',
              [await tokenHash(link)],
            )
          ).rowCount,
          1,
        );
        await assert.rejects(
          withTransaction(runtime, { kind: 'anonymous' }, (db) =>
            db.query('SELECT atelier.revoke_resource_access($1)', [resource]),
          ),
          { code: '42501' },
        );
        await revokeResourceAccess(runtime, auth, jwt, resource);
        assert.equal(
          (
            await maintenance.query(
              "SELECT * FROM atelier.audit_events WHERE action='access.resource.revoke' AND resource_id=$1",
              [resource],
            )
          ).rowCount,
          1,
        );
        await assert.rejects(
          withResource(
            runtime,
            result.session,
            resource,
            'read',
            async () => {},
          ),
          AccessDenied,
        );
      },
    );
    await t.test(
      'grant/session expiry and resource revoke/reopen retain denial',
      async () => {
        const csrf = randomToken();
        const exchange = (link) =>
          exchangeResourceLink(
            runtime,
            new Request('https://local.invalid', {
              method: 'POST',
              headers: {
                origin: 'https://local.invalid',
                cookie: '__Host-atelier-csrf=' + csrf,
              },
            }),
            'https://local.invalid',
            csrf,
            link,
            new Date(Date.now() + 300000),
          );
        const link = await issueResourceLink(
          runtime,
          auth,
          jwt,
          resource,
          ['read'],
          new Date(Date.now() + 600000),
        );
        const scoped = await exchange(link);
        await maintenance.query(
          "UPDATE atelier.resource_sessions SET expires_at=clock_timestamp()-interval '1 second' WHERE token_hash=$1",
          [await tokenHash(scoped.session)],
        );
        await assert.rejects(
          withResource(
            runtime,
            scoped.session,
            resource,
            'read',
            async () => {},
          ),
          AccessDenied,
        );
        const link2 = await issueResourceLink(
          runtime,
          auth,
          jwt,
          resource,
          ['read'],
          new Date(Date.now() + 600000),
        );
        const scoped2 = await exchange(link2);
        await maintenance.query(
          'UPDATE atelier.protected_resources SET revoked_at=clock_timestamp() WHERE id=$1',
          [resource],
        );
        await maintenance.query(
          'UPDATE atelier.protected_resources SET revoked_at=NULL WHERE id=$1',
          [resource],
        );
        await assert.rejects(
          withResource(
            runtime,
            scoped2.session,
            resource,
            'read',
            async () => {},
          ),
          AccessDenied,
        );
        const link3 = await issueResourceLink(
          runtime,
          auth,
          jwt,
          resource,
          ['read'],
          new Date(Date.now() + 600000),
        );
        await maintenance.query(
          "UPDATE atelier.access_grants SET expires_at=clock_timestamp()-interval '1 second' WHERE token_hash=$1",
          [await tokenHash(link3)],
        );
        await assert.rejects(exchange(link3), AccessDenied);
      },
    );
    await t.test(
      'absolute and idle expiry require a new provider session; stale MFA cannot activate',
      async () => {
        await assert.rejects(
          activateAdmin(
            runtime,
            auth,
            await f.token({
              amr: [
                {
                  method: 'totp',
                  timestamp: Math.floor(Date.now() / 1000) - 120,
                },
              ],
            }),
            600,
            300,
            60,
          ),
          AccessDenied,
        );
        const equalBoundsSession = '30000000-0000-0000-0000-000000000006';
        await maintenance.query(
          'INSERT INTO auth.sessions(id,user_id) VALUES($1,$2)',
          [equalBoundsSession, subject],
        );
        await activateAdmin(
          runtime,
          auth,
          await f.token({ session_id: equalBoundsSession }),
          600,
          600,
          60,
        );
        assert.equal(
          (
            await maintenance.query(
              'SELECT expires_at=idle_expires_at AS same FROM atelier.admin_sessions WHERE provider_session_id=$1',
              [equalBoundsSession],
            )
          ).rows[0].same,
          true,
        );
        for (const [sid, expiry] of [
          [
            '30000000-0000-0000-0000-000000000004',
            "created_at=statement_timestamp()-interval '2 hours',expires_at=statement_timestamp()-interval '1 hour',idle_expires_at=statement_timestamp()-interval '1 hour'",
          ],
          [
            '30000000-0000-0000-0000-000000000005',
            "idle_expires_at=clock_timestamp()-interval '1 second'",
          ],
        ]) {
          await maintenance.query(
            'INSERT INTO auth.sessions(id,user_id) VALUES($1,$2)',
            [sid, subject],
          );
          const signed = await f.token({ session_id: sid });
          await activateAdmin(runtime, auth, signed, 600, 300, 60);
          await maintenance.query(
            'UPDATE atelier.admin_sessions SET ' +
              expiry +
              ' WHERE provider_session_id=$1',
            [sid],
          );
          await assert.rejects(
            withAdmin(runtime, auth, signed, async () => {}),
            AccessDenied,
          );
          await assert.rejects(
            activateAdmin(runtime, auth, signed, 600, 300, 60),
            AccessDenied,
          );
        }
      },
    );
    await t.test(
      'admin-session revoke, provider sign-out and membership reopen never revive old sessions',
      async () => {
        await revokeAdminSession(runtime, auth, jwt);
        await assert.rejects(
          withAdmin(runtime, auth, jwt, async () => {}),
          AccessDenied,
        );
        await assert.rejects(
          activateAdmin(runtime, auth, jwt, 600, 300, 60),
          AccessDenied,
        );
        await assert.rejects(
          maintenance.query(
            'UPDATE atelier.admin_sessions SET revoked_at=NULL WHERE provider_session_id=$1',
            [sessionId],
          ),
          { code: '23514' },
        );
        const sid2 = '30000000-0000-0000-0000-000000000002';
        const jwt2 = await f.token({ session_id: sid2 });
        await maintenance.query(
          'INSERT INTO auth.sessions(id,user_id) VALUES ($1,$2)',
          [sid2, subject],
        );
        await activateAdmin(runtime, auth, jwt2, 600, 300, 60);
        await maintenance.query(
          'UPDATE atelier.admin_memberships SET revoked_at=clock_timestamp() WHERE subject=$1',
          [subject],
        );
        await maintenance.query(
          'UPDATE atelier.admin_memberships SET revoked_at=NULL WHERE subject=$1',
          [subject],
        );
        await assert.rejects(
          withAdmin(runtime, auth, jwt2, async () => {}),
          AccessDenied,
        );
        await assert.rejects(
          activateAdmin(
            runtime,
            auth,
            await f.token({ session_id: sid2 }),
            600,
            300,
            60,
          ),
          AccessDenied,
        ); // refreshed JWT, same old provider session
        const sid3 = '30000000-0000-0000-0000-000000000003';
        const jwt3 = await f.token({
          session_id: sid3,
          amr: [
            { method: 'totp', timestamp: Math.floor(Date.now() / 1000) + 1 },
          ],
        });
        await maintenance.query(
          'INSERT INTO auth.sessions(id,user_id) VALUES ($1,$2)',
          [sid3, subject],
        );
        await activateAdmin(runtime, auth, jwt3, 600, 300, 60);
        await withAdmin(runtime, auth, jwt3, async () => {});
        await maintenance.query('DELETE FROM auth.sessions WHERE id=$1', [
          sid3,
        ]);
        await assert.rejects(
          withAdmin(runtime, auth, jwt3, async () => {}),
          AccessDenied,
        );
      },
    );
    await t.test(
      'raw grant/session tables, privileged provider rows and expired or revoked resources are denied',
      async () => {
        for (const table of [
          'auth.sessions',
          'atelier.access_grants',
          'atelier.resource_sessions',
          'atelier.protected_resources',
        ]) {
          await assert.rejects(runtime.query('SELECT * FROM ' + table), {
            code: '42501',
          });
        }
        await assert.rejects(
          withResource(
            runtime,
            randomToken(),
            resource,
            'read',
            async () => {},
          ),
          AccessDenied,
        );
        const { rows } = await runtime.query(
          "SELECT current_setting('atelier.session_hash',true) AS hash",
        );
        assert.ok(!rows[0].hash);
      },
    );
  },
);
