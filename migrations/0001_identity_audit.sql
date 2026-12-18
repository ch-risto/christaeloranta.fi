-- Roles are provisioned separately. No credentials or hosted account changes here.
CREATE SCHEMA atelier;
REVOKE ALL ON SCHEMA atelier FROM PUBLIC;
GRANT USAGE ON SCHEMA atelier TO atelier_runtime;

ALTER DEFAULT PRIVILEGES IN SCHEMA atelier REVOKE ALL ON TABLES FROM PUBLIC;
ALTER DEFAULT PRIVILEGES IN SCHEMA atelier REVOKE ALL ON SEQUENCES FROM PUBLIC;
ALTER DEFAULT PRIVILEGES IN SCHEMA atelier REVOKE EXECUTE ON FUNCTIONS FROM PUBLIC;

CREATE TABLE atelier.admin_memberships (
  subject uuid PRIMARY KEY,
  granted_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  revoked_at timestamptz,
  CHECK (revoked_at IS NULL OR revoked_at >= granted_at)
);
ALTER TABLE atelier.admin_memberships ENABLE ROW LEVEL SECURITY;
ALTER TABLE atelier.admin_memberships FORCE ROW LEVEL SECURITY;
CREATE POLICY own_membership ON atelier.admin_memberships FOR SELECT TO atelier_runtime
  USING (subject::text = current_setting('atelier.subject', true)
    AND current_setting('atelier.actor_kind', true) = 'admin'
    AND current_setting('atelier.assurance', true) = 'aal2');
GRANT SELECT ON atelier.admin_memberships TO atelier_runtime;

CREATE TABLE atelier.audit_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_subject uuid NOT NULL REFERENCES atelier.admin_memberships(subject),
  action text NOT NULL CHECK (action ~ '^[a-z][a-z0-9_.]{0,79}$'),
  resource_id uuid NOT NULL,
  occurred_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
ALTER TABLE atelier.audit_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE atelier.audit_events FORCE ROW LEVEL SECURITY;
CREATE POLICY active_admin ON atelier.audit_events TO atelier_runtime
  USING (EXISTS (SELECT 1 FROM atelier.admin_memberships WHERE revoked_at IS NULL))
  WITH CHECK (actor_subject::text = current_setting('atelier.subject', true)
    AND EXISTS (SELECT 1 FROM atelier.admin_memberships WHERE revoked_at IS NULL));
-- Runtime cannot edit history, memberships, schemas, policies, or migration metadata.
GRANT SELECT, INSERT ON atelier.audit_events TO atelier_runtime;
