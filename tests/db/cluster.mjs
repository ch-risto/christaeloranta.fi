import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdtemp, mkdir, readFile, rm } from 'node:fs/promises';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { Pool } from 'pg';

export async function createTestCluster() {
  const parent = path.resolve(os.tmpdir());
  const root = await mkdtemp(path.join(parent, 'atelier-foundation-'));
  const data = path.join(root, 'data');
  const bin =
    process.env.ATELIER_TEST_PG_BIN ||
    (process.platform === 'win32'
      ? 'C:\\Program Files\\PostgreSQL\\17\\bin'
      : execFileSync('pg_config', ['--bindir'], { encoding: 'utf8' }).trim());
  const executable = (name) =>
    path.join(bin, name + (process.platform === 'win32' ? '.exe' : ''));
  const run = (name, args) =>
    execFileSync(executable(name), args, {
      stdio: 'ignore',
      timeout: 120000,
      windowsHide: true,
    });
  let started = false;
  const pools = [];
  async function close() {
    await Promise.all(pools.map((pool) => pool.end()));
    if (started || existsSync(path.join(data, 'postmaster.pid'))) {
      run('pg_ctl', ['-D', data, 'stop', '-m', 'immediate', '-w']);
    }
    // Delete only the newly created test directory under the verified temp parent.
    if (
      path.dirname(path.resolve(root)) !== parent ||
      !path.basename(root).startsWith('atelier-foundation-')
    ) {
      throw new Error('Refusing unsafe test cleanup');
    }
    await rm(root, {
      recursive: true,
      force: true,
      maxRetries: 10,
      retryDelay: 100,
    });
  }
  try {
    await mkdir(data);
    const probe = net.createServer();
    await new Promise((resolve, reject) => {
      probe.once('error', reject);
      probe.listen(0, '127.0.0.1', resolve);
    });
    const port = probe.address().port;
    await new Promise((resolve, reject) =>
      probe.close((error) => (error ? reject(error) : resolve())),
    );
    run('initdb', [
      '-D',
      data,
      '--username=atelier_test_admin',
      '--auth-local=trust',
      '--auth-host=trust',
      '--encoding=UTF8',
      '--no-locale',
    ]);
    run('pg_ctl', [
      '-D',
      data,
      '-l',
      path.join(root, 'postgres.log'),
      '-o',
      `-h 127.0.0.1 -p ${port}${process.platform === 'win32' ? '' : ' -c unix_socket_directories='}`,
      'start',
      '-w',
    ]);
    started = true;
    const pool = (user, database = 'atelier_test') => {
      const instance = new Pool({
        host: '127.0.0.1',
        port,
        user,
        database,
        // Never consult a developer's PGPASSWORD/.pgpass, PGSSLMODE or PGOPTIONS.
        password: 'fictional-test-only',
        ssl: false,
        options: '',
        max: 2,
        connectionTimeoutMillis: 3000,
      });
      pools.push(instance);
      return instance;
    };
    const admin = pool('atelier_test_admin', 'postgres');
    await admin.query(
      `CREATE ROLE atelier_runtime LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT NOBYPASSRLS`,
    );
    await admin.query(
      `CREATE ROLE atelier_migrator LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT NOBYPASSRLS`,
    );
    await admin.query('CREATE DATABASE atelier_test OWNER atelier_migrator');
    await admin.query(
      'CREATE ROLE atelier_jobs LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT NOBYPASSRLS',
    );
    return {
      root,
      pool,
      close,
      version: (await admin.query('SELECT version()')).rows[0].version,
      runBinary: run,
      connection: {
        host: '127.0.0.1',
        port,
        user: 'atelier_test_admin',
        database: 'atelier_test',
      },
    };
  } catch (error) {
    // Test-only server logs contain fictional setup data and explain startup failures.
    const log = await readFile(path.join(root, 'postgres.log'), 'utf8').catch(
      () => '',
    );
    const setupError = new Error(`Isolated PostgreSQL setup failed. ${log}`, {
      cause: error,
    });
    try {
      await close();
    } catch (cleanupError) {
      throw new AggregateError(
        [setupError, cleanupError],
        'Test cluster setup and cleanup failed',
      );
    }
    throw setupError;
  }
}
