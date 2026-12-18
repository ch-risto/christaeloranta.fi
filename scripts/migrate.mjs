import { createHash } from 'node:crypto';
import { readFile, readdir } from 'node:fs/promises';
import path from 'node:path';

/** Run reviewed SQL with an owner connection, never the application runtime role. */
export async function migrate(pool, directory = path.resolve('migrations')) {
  const names = (await readdir(directory))
    .filter((name) => name.endsWith('.sql'))
    .sort();
  const migrations = await Promise.all(
    names.map(async (name) => {
      if (!/^\d{4}_[a-z0-9_]+\.sql$/.test(name))
        throw new Error('Invalid migration filename');
      const sql = await readFile(path.join(directory, name), 'utf8');
      return {
        name,
        sql,
        sha256: createHash('sha256').update(sql).digest('hex'),
      };
    }),
  );
  const client = await pool.connect();
  let discard = false;
  const connectionError = () => {
    discard = true;
  };
  client.on('error', connectionError);
  try {
    await client.query('BEGIN');
    await client.query("SET LOCAL lock_timeout = '5s'");
    await client.query("SET LOCAL statement_timeout = '30s'");
    await client.query('SELECT pg_advisory_xact_lock(1096041804, 1)');
    await client.query('CREATE SCHEMA IF NOT EXISTS atelier_migrations');
    await client.query('REVOKE ALL ON SCHEMA atelier_migrations FROM PUBLIC');
    await client.query(`CREATE TABLE IF NOT EXISTS atelier_migrations.applied (
      name text PRIMARY KEY, sha256 text NOT NULL CHECK (length(sha256) = 64),
      applied_at timestamptz NOT NULL DEFAULT clock_timestamp()
    )`);
    const { rows } = await client.query(
      'SELECT name, sha256 FROM atelier_migrations.applied ORDER BY name',
    );
    // Never silently accept a changed, missing, or newly inserted historical migration.
    for (let index = 0; index < rows.length; index += 1) {
      if (
        rows[index].name !== migrations[index]?.name ||
        rows[index].sha256 !== migrations[index]?.sha256
      ) {
        throw new Error(
          'Applied migration history differs from reviewed source',
        );
      }
    }
    for (const migration of migrations.slice(rows.length)) {
      await client.query(migration.sql);
      await client.query(
        'INSERT INTO atelier_migrations.applied(name, sha256) VALUES ($1, $2)',
        [migration.name, migration.sha256],
      );
    }
    await client.query('COMMIT');
    return migrations.length - rows.length;
  } catch (error) {
    try {
      await client.query('ROLLBACK');
    } catch {
      discard = true;
    }
    throw error;
  } finally {
    client.release(discard);
    client.removeListener('error', connectionError);
  }
}
