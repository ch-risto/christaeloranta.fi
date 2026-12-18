import { Pool } from 'pg';

/** One short-lived application pool per invocation; Hyperdrive owns the upstream pool. */
export function invocationDatabase(
  binding: { connectionString: string } | undefined,
) {
  if (!binding?.connectionString) throw new Error('Database binding missing');
  const url = new URL(binding.connectionString);
  if (!['postgres:', 'postgresql:'].includes(url.protocol) || !url.hostname)
    throw new Error('Invalid database binding');
  return new Pool({
    connectionString: binding.connectionString,
    max: 1,
    connectionTimeoutMillis: 3000,
    query_timeout: 6000,
    application_name: 'atelier-foundation',
  });
}
