import assert from 'node:assert/strict';
import { writeFile, readFile, mkdir } from 'node:fs/promises';
import path from 'node:path';
import test from 'node:test';
import { createTestCluster } from './cluster.mjs';
import { foundation } from './setup.mjs';
import {
  verifyArtifacts,
  hashArtifact,
  quarantineRestoredJobs,
  replayRevocations,
} from '../../src/server/operations/recovery.ts';
import {
  withResource,
  randomToken,
  tokenHash,
} from '../../src/server/auth/access.ts';
import { withTransaction } from '../../src/server/db/transaction.ts';
import { enqueue, claim, health } from '../../src/server/events/jobs.ts';

test(
  'real PG dump/restore plus fictional media/contract packages, quarantine and revocation replay',
  { timeout: 240000 },
  async (t) => {
    const source = await createTestCluster(),
      target = await createTestCluster();
    t.after(async () => {
      await source.close();
      await target.close();
    });
    const { maintenance, jobs } = await foundation(source);
    const resource = '20000000-0000-0000-0000-000000000001',
      asset = '60000000-0000-0000-0000-000000000001';
    const linkHash = await tokenHash(randomToken()),
      session = randomToken(),
      sessionHash = await tokenHash(session);
    const bytes = new TextEncoder().encode(
      'FICTIONAL_MEDIA_BYTES_NOT_AN_IMAGE',
    );
    const objectKey = `private/${resource}/${asset}.webp`;
    await maintenance.query(
      'INSERT INTO atelier.protected_resources(id) VALUES($1)',
      [resource],
    );
    const grant = (
      await maintenance.query(
        "INSERT INTO atelier.access_grants(resource_id,access_revision,token_hash,purpose,permissions,expires_at,consumed_at) VALUES($1,1,$2,'project-access',ARRAY['read'],clock_timestamp()+interval '1 hour',clock_timestamp()) RETURNING id",
        [resource, linkHash],
      )
    ).rows[0].id;
    await maintenance.query(
      "INSERT INTO atelier.resource_sessions(grant_id,token_hash,expires_at) VALUES($1,$2,clock_timestamp()+interval '1 hour')",
      [grant, sessionHash],
    );
    await maintenance.query(
      "INSERT INTO atelier.media_assets(id,resource_id,visibility,object_key,sha256,byte_size,width,height,alt) VALUES($1,$2,'private',$3,$4,$5,1,1,'fictional')",
      [asset, resource, objectKey, await hashArtifact(bytes), bytes.length],
    );
    await withTransaction(jobs, { kind: 'system' }, (db) =>
      enqueue(db, 'email', 'restore-fixture', {
        subject: 'Fictional',
        text: 'Fictional',
      }),
    );
    const dump = path.join(source.root, 'snapshot.dump');
    const args = (c) => [
      '-h',
      c.host,
      '-p',
      String(c.port),
      '-U',
      c.user,
      '-d',
      c.database,
    ];
    source.runBinary('pg_dump', [
      ...args(source.connection),
      '-Fc',
      '-n',
      'atelier',
      '-n',
      'atelier_migrations',
      '-f',
      dump,
    ]);
    const store = path.join(target.root, 'objects');
    await mkdir(path.join(store, path.dirname(objectKey)), { recursive: true });
    await writeFile(path.join(store, objectKey), bytes);
    // An immutable contract package produced after the DB snapshot is independently checked.
    const contract = new TextEncoder().encode(
      JSON.stringify({
        reference: 'FICTIONAL-001',
        version: 1,
        totalCents: 1000,
        terms: 'fixture-v1',
      }),
    );
    await mkdir(path.join(store, 'contracts'));
    await writeFile(path.join(store, 'contracts/fixture.json'), contract);
    const manifest = [
      {
        key: objectKey,
        sha256: await hashArtifact(bytes),
        bytes: bytes.length,
      },
      {
        key: 'contracts/fixture.json',
        sha256: await hashArtifact(contract),
        bytes: contract.length,
      },
    ];
    assert.equal(
      await verifyArtifacts(
        manifest,
        async (key) => new Uint8Array(await readFile(path.join(store, key))),
      ),
      2,
    );
    await assert.rejects(
      verifyArtifacts(
        [{ ...manifest[0], sha256: '0'.repeat(64) }],
        async () => bytes,
      ),
      /integrity/,
    );
    // Provider-owned Auth data is not in the application backup and is provisioned separately here as a fixture.
    const targetAdmin = target.pool('atelier_test_admin');
    await targetAdmin.query(
      'CREATE SCHEMA auth;CREATE TABLE auth.sessions(id uuid PRIMARY KEY,user_id uuid NOT NULL,created_at timestamptz NOT NULL DEFAULT clock_timestamp());GRANT USAGE ON SCHEMA auth TO atelier_migrator;GRANT SELECT(id,user_id,created_at) ON auth.sessions TO atelier_migrator',
    );
    target.runBinary('pg_restore', [...args(target.connection), dump]);
    const runtime = target.pool('atelier_runtime'),
      targetJobs = target.pool('atelier_jobs');
    await withResource(runtime, session, resource, 'read', async () => {});
    const db = await targetAdmin.connect();
    try {
      await db.query('BEGIN');
      await quarantineRestoredJobs(db);
      const removed = await replayRevocations(db, [
        { kind: 'resource', id: resource, revision: 2, revokedAt: new Date() },
        { kind: 'media', id: asset, revision: 1, revokedAt: new Date() },
      ]);
      assert.deepEqual(removed, [objectKey]);
      await db.query('COMMIT');
    } finally {
      db.release();
    }
    await assert.rejects(
      withResource(runtime, session, resource, 'read', async () => {}),
    );
    await withTransaction(targetJobs, { kind: 'system' }, (db) =>
      enqueue(db, 'email', 'after-restore', {
        subject: 'Fictional',
        text: 'Fictional',
      }),
    );
    assert.equal(await claim(targetJobs, new Date()), undefined);
    assert.equal((await health(targetJobs)).recoveryRequired, true);
    const policy = (
      await targetAdmin.query(
        "SELECT relrowsecurity,relforcerowsecurity,pg_get_userbyid(relowner) AS owner FROM pg_class WHERE oid='atelier.media_assets'::regclass",
      )
    ).rows[0];
    assert.deepEqual(policy, {
      relrowsecurity: true,
      relforcerowsecurity: true,
      owner: 'atelier_migrator',
    });
    assert.equal(
      (await targetAdmin.query('SELECT * FROM atelier.media_assets')).rowCount,
      0,
    );
    assert.equal(
      (
        await targetAdmin.query(
          "SELECT count(*)::integer AS n FROM atelier.durable_jobs WHERE state='quarantined'",
        )
      ).rows[0].n,
      1,
    );
    assert.equal(
      JSON.parse(new TextDecoder().decode(contract)).totalCents,
      1000,
    );
  },
);
