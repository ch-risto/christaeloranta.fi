GRANT USAGE ON SCHEMA atelier TO atelier_jobs;
CREATE TABLE atelier.event_inbox (
  provider text NOT NULL CHECK (provider = 'stripe-test'),
  event_id text NOT NULL CHECK (length(event_id) BETWEEN 1 AND 200),
  event_type text NOT NULL CHECK (length(event_type) BETWEEN 1 AND 200),
  object_id text NOT NULL CHECK (length(object_id) BETWEEN 1 AND 200),
  received_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  applied_at timestamptz,
  PRIMARY KEY(provider,event_id)
);
ALTER TABLE atelier.event_inbox ENABLE ROW LEVEL SECURITY;
ALTER TABLE atelier.event_inbox FORCE ROW LEVEL SECURITY;
CREATE POLICY system_only ON atelier.event_inbox TO atelier_jobs
  USING (current_setting('atelier.actor_kind',true) = 'system')
  WITH CHECK (current_setting('atelier.actor_kind',true) = 'system');
GRANT SELECT, INSERT ON atelier.event_inbox TO atelier_jobs;
GRANT UPDATE(applied_at) ON atelier.event_inbox TO atelier_jobs;
CREATE POLICY maintenance_owner ON atelier.event_inbox TO CURRENT_USER USING(true) WITH CHECK(true);

CREATE TABLE atelier.durable_jobs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  kind text NOT NULL CHECK (kind IN ('email','stripe-reconcile','maintenance')),
  idempotency_key text NOT NULL UNIQUE CHECK(length(idempotency_key) BETWEEN 1 AND 200),
  payload jsonb NOT NULL CHECK(jsonb_typeof(payload) = 'object' AND octet_length(payload::text)<=65536),
  state text NOT NULL DEFAULT 'pending' CHECK(state IN ('pending','running','succeeded','dead','quarantined')),
  attempts integer NOT NULL DEFAULT 0 CHECK(attempts >= 0),
  max_attempts integer NOT NULL DEFAULT 5 CHECK(max_attempts BETWEEN 1 AND 12),
  available_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  lease_token uuid, lease_until timestamptz, first_attempt_at timestamptz,
  provider_reference text, failure_code text CHECK(failure_code IN ('handler_failed','attempt_limit','delivery_window_expired','handler_missing')),
  CHECK (attempts <= max_attempts),
  CHECK ((state = 'running' AND lease_token IS NOT NULL AND lease_until IS NOT NULL)
    OR (state <> 'running' AND lease_token IS NULL AND lease_until IS NULL))
);
CREATE INDEX job_due ON atelier.durable_jobs(available_at,id) WHERE state='pending';
CREATE INDEX job_expired_lease ON atelier.durable_jobs(lease_until,id) WHERE state='running';
ALTER TABLE atelier.durable_jobs ENABLE ROW LEVEL SECURITY;
ALTER TABLE atelier.durable_jobs FORCE ROW LEVEL SECURITY;
CREATE POLICY system_only ON atelier.durable_jobs TO atelier_jobs
  USING(current_setting('atelier.actor_kind',true)='system') WITH CHECK(current_setting('atelier.actor_kind',true)='system');
CREATE POLICY admin_read ON atelier.durable_jobs FOR SELECT TO atelier_runtime USING(atelier.authorized_admin());
CREATE POLICY admin_enqueue ON atelier.durable_jobs FOR INSERT TO atelier_runtime
  WITH CHECK(atelier.authorized_admin() AND state='pending' AND attempts=0 AND provider_reference IS NULL AND lease_token IS NULL);
GRANT SELECT, INSERT, UPDATE ON atelier.durable_jobs TO atelier_jobs;
GRANT SELECT, INSERT ON atelier.durable_jobs TO atelier_runtime;
CREATE POLICY maintenance_owner ON atelier.durable_jobs TO CURRENT_USER USING(true) WITH CHECK(true);

CREATE TABLE atelier.job_heartbeat (
  name text PRIMARY KEY CHECK(name='scheduled'), completed_at timestamptz NOT NULL
);
ALTER TABLE atelier.job_heartbeat ENABLE ROW LEVEL SECURITY;
ALTER TABLE atelier.job_heartbeat FORCE ROW LEVEL SECURITY;
CREATE POLICY system_only ON atelier.job_heartbeat TO atelier_jobs
  USING(current_setting('atelier.actor_kind',true)='system') WITH CHECK(current_setting('atelier.actor_kind',true)='system');
GRANT SELECT, INSERT, UPDATE ON atelier.job_heartbeat TO atelier_jobs;
CREATE POLICY maintenance_owner ON atelier.job_heartbeat TO CURRENT_USER USING(true) WITH CHECK(true);

CREATE TABLE atelier.foundation_state(id boolean PRIMARY KEY CHECK(id), recovery_required boolean NOT NULL);
INSERT INTO atelier.foundation_state VALUES(true,false);
ALTER TABLE atelier.foundation_state ENABLE ROW LEVEL SECURITY;
ALTER TABLE atelier.foundation_state FORCE ROW LEVEL SECURITY;
CREATE POLICY maintenance_owner ON atelier.foundation_state TO CURRENT_USER USING(true) WITH CHECK(true);
CREATE POLICY system_read ON atelier.foundation_state FOR SELECT TO atelier_jobs USING(current_setting('atelier.actor_kind',true)='system');
GRANT SELECT ON atelier.foundation_state TO atelier_jobs;
CREATE FUNCTION atelier.transactions_allowed() RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
  SELECT NOT recovery_required FROM atelier.foundation_state WHERE id=true
$$;
REVOKE ALL ON FUNCTION atelier.transactions_allowed() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION atelier.transactions_allowed() TO atelier_runtime,atelier_jobs;
