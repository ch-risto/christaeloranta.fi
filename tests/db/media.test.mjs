import assert from 'node:assert/strict';
import test from 'node:test';
import { createTestCluster } from './cluster.mjs';
import { foundation } from './setup.mjs';
import { managedClient, AccessDenied } from '../../src/server/auth/managed.ts';
import {
  randomToken,
  tokenHash,
  withResource,
} from '../../src/server/auth/access.ts';
import { mediaStore, privateMedia } from '../../src/server/media/storage.ts';
import { hashArtifact } from '../../src/server/operations/recovery.ts';

test(
  'media: explicit public projection and grant-checked private Storage proxy (provider fixture)',
  { timeout: 240000 },
  async (t) => {
    const cluster = await createTestCluster();
    t.after(() => cluster.close());
    const { maintenance, runtime } = await foundation(cluster);
    const resource = '20000000-0000-0000-0000-000000000001',
      other = '20000000-0000-0000-0000-000000000002',
      asset = '60000000-0000-0000-0000-000000000001',
      publicAsset = '60000000-0000-0000-0000-000000000002';
    const session = randomToken(),
      bytes = new TextEncoder().encode('FICTIONAL_STORAGE_BYTES'),
      key = `private/${resource}/${asset}.webp`;
    await maintenance.query(
      'INSERT INTO atelier.protected_resources(id) VALUES($1),($2)',
      [resource, other],
    );
    const grant = (
      await maintenance.query(
        "INSERT INTO atelier.access_grants(resource_id,access_revision,token_hash,purpose,permissions,expires_at,consumed_at) VALUES($1,1,$2,'project-access',ARRAY['read'],clock_timestamp()+interval '1 hour',clock_timestamp()) RETURNING id",
        [resource, await tokenHash(randomToken())],
      )
    ).rows[0].id;
    await maintenance.query(
      "INSERT INTO atelier.resource_sessions(grant_id,token_hash,expires_at) VALUES($1,$2,clock_timestamp()+interval '1 hour')",
      [grant, await tokenHash(session)],
    );
    await maintenance.query(
      "INSERT INTO atelier.media_assets(id,resource_id,visibility,object_key,sha256,byte_size,width,height,alt) VALUES($1,$2,'private',$3,$4,$5,1,1,'private fixture')",
      [asset, resource, key, await hashArtifact(bytes), bytes.length],
    );
    await maintenance.query(
      "INSERT INTO atelier.media_assets(id,visibility,object_key,sha256,byte_size,width,height,alt) VALUES($1,'public',$2,$3,$4,1,1,'public fixture')",
      [
        publicAsset,
        `public/${publicAsset}.webp`,
        await hashArtifact(bytes),
        bytes.length,
      ],
    );
    let downloads = 0;
    const client = managedClient(
      'https://storage.fixture.invalid',
      'sb_publishable_fictional_fixture',
      async (input, init) => {
        const path = new URL(String(input)).pathname;
        assert.ok(path.startsWith('/storage/v1/object/'));
        if (init?.method === 'POST') return Response.json({ Key: key });
        downloads++;
        return new Response(bytes, {
          headers: { 'Content-Type': 'image/webp' },
        });
      },
    );
    const store = mediaStore(client, 'private-fixture', 'public-fixture');
    assert.throws(() => mediaStore(client, 'same', 'same'));
    const response = await privateMedia(
      runtime,
      store,
      session,
      resource,
      asset,
    );
    assert.equal(response.status, 200);
    assert.equal(downloads, 1);
    assert.equal(response.headers.get('cache-control'), 'private, no-store');
    assert.deepEqual(new Uint8Array(await response.arrayBuffer()), bytes);
    await assert.rejects(
      privateMedia(runtime, store, session, other, asset),
      AccessDenied,
    );
    assert.equal(downloads, 1);
    await withResource(runtime, session, resource, 'read', async (db) => {
      assert.equal(
        (
          await db.query(
            "SELECT id FROM atelier.media_assets WHERE visibility='public'",
          )
        ).rows[0].id,
        publicAsset,
      );
    });
    await assert.rejects(
      withResource(runtime, session, resource, 'read', (db) =>
        db.query(
          "UPDATE atelier.media_assets SET visibility='public' WHERE id=$1",
          [asset],
        ),
      ),
      { code: '42501' },
    );
    await maintenance.query(
      'UPDATE atelier.access_grants SET revoked_at=clock_timestamp() WHERE id=$1',
      [grant],
    );
    await assert.rejects(
      privateMedia(runtime, store, session, resource, asset),
      AccessDenied,
    );
    assert.equal(downloads, 1);
    await assert.rejects(
      store.getPrivate('../private/leak.webp'),
      AccessDenied,
    );
  },
);
