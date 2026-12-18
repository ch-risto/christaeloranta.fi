import { migrate } from '../../scripts/migrate.mjs';
export async function foundation(cluster) {
  const maintenance = cluster.pool('atelier_test_admin');
  await maintenance.query(`CREATE SCHEMA auth;
    CREATE TABLE auth.sessions(id uuid PRIMARY KEY,user_id uuid NOT NULL,created_at timestamptz NOT NULL DEFAULT clock_timestamp());
    GRANT USAGE ON SCHEMA auth TO atelier_migrator;
    GRANT SELECT(id,user_id,created_at) ON auth.sessions TO atelier_migrator`);
  await migrate(cluster.pool('atelier_migrator'));
  return {
    maintenance,
    jobs: cluster.pool('atelier_jobs'),
    runtime: cluster.pool('atelier_runtime'),
  };
}
