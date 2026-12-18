import type { PoolClient } from 'pg';

export type Artifact = { key: string; sha256: string; bytes: number };
export async function hashArtifact(bytes: Uint8Array) {
  return Array.from(
    new Uint8Array(
      await crypto.subtle.digest('SHA-256', new Uint8Array(bytes)),
    ),
    (b) => b.toString(16).padStart(2, '0'),
  ).join('');
}
/** Encrypted backup tooling/keys are operator-owned; this checks decrypted fictional/approved artifacts. */
export async function verifyArtifacts(
  manifest: Artifact[],
  read: (key: string) => Promise<Uint8Array>,
) {
  if (
    manifest.length > 10000 ||
    new Set(manifest.map((a) => a.key)).size !== manifest.length
  )
    throw new Error('Invalid recovery manifest');
  for (const entry of manifest) {
    if (
      !/^[a-zA-Z0-9_/-]+\.(webp|json)$/.test(entry.key) ||
      entry.key.includes('..') ||
      entry.key.startsWith('/') ||
      !/^[a-f0-9]{64}$/.test(entry.sha256) ||
      !Number.isSafeInteger(entry.bytes) ||
      entry.bytes < 1 ||
      entry.bytes > 8000000
    )
      throw new Error('Invalid recovery entry');
    const bytes = await read(entry.key);
    if (
      bytes.byteLength !== entry.bytes ||
      (await hashArtifact(bytes)) !== entry.sha256
    )
      throw new Error('Recovery integrity mismatch');
  }
  return manifest.length;
}
/** Maintenance connection only. Caller wraps this and tombstone replay in its restore transaction. */
export async function quarantineRestoredJobs(db: PoolClient) {
  await db.query(
    "UPDATE atelier.durable_jobs SET state='quarantined',lease_token=NULL,lease_until=NULL WHERE state IN ('pending','running')",
  );
  await db.query(
    'UPDATE atelier.foundation_state SET recovery_required=true WHERE id=true',
  );
}
export async function replayRevocations(
  db: PoolClient,
  records: {
    kind: 'admin' | 'resource' | 'media';
    id: string;
    revision: number;
    revokedAt: Date;
  }[],
) {
  const removedKeys: string[] = [];
  for (const record of records) {
    if (
      !/^[a-f0-9-]{36}$/i.test(record.id) ||
      !Number.isSafeInteger(record.revision) ||
      record.revision < 1 ||
      !Number.isFinite(record.revokedAt.getTime())
    )
      throw new Error('Invalid recovery tombstone');
    if (record.kind === 'admin')
      await db.query(
        'UPDATE atelier.admin_memberships SET access_revision=GREATEST(access_revision,$2),revoked_at=COALESCE(revoked_at,$3) WHERE subject=$1',
        [record.id, record.revision, record.revokedAt],
      );
    else if (record.kind === 'resource')
      await db.query(
        'UPDATE atelier.protected_resources SET access_revision=GREATEST(access_revision,$2),revoked_at=COALESCE(revoked_at,$3) WHERE id=$1',
        [record.id, record.revision, record.revokedAt],
      );
    else if (record.kind === 'media') {
      const { rows } = await db.query(
        'DELETE FROM atelier.media_assets WHERE id=$1 RETURNING object_key',
        [record.id],
      );
      removedKeys.push(...rows.map((r) => String(r.object_key)));
    } else throw new Error('Invalid recovery tombstone');
  }
  return removedKeys;
}
