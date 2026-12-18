-- Supabase's existing auth.sessions is read only through bounded boolean functions.
-- The migration owner needs SELECT(id,user_id,created_at), not a runtime auth-schema grant.
ALTER TABLE atelier.admin_memberships
  ADD COLUMN access_revision bigint NOT NULL DEFAULT 1 CHECK (access_revision > 0),
  ADD COLUMN sessions_valid_after timestamptz NOT NULL DEFAULT '-infinity';
CREATE POLICY maintenance_owner ON atelier.admin_memberships TO CURRENT_USER USING (true) WITH CHECK (true);
CREATE FUNCTION atelier.membership_revision() RETURNS trigger LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  IF NEW.revoked_at IS NOT NULL AND NEW.revoked_at IS DISTINCT FROM OLD.revoked_at THEN
    NEW.access_revision := GREATEST(NEW.access_revision, OLD.access_revision + 1);
    NEW.sessions_valid_after := GREATEST(NEW.sessions_valid_after, clock_timestamp());
  END IF;
  IF NEW.access_revision < OLD.access_revision OR NEW.sessions_valid_after < OLD.sessions_valid_after THEN
    RAISE EXCEPTION 'Access revision cannot decrease' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER membership_revision BEFORE UPDATE ON atelier.admin_memberships
  FOR EACH ROW EXECUTE FUNCTION atelier.membership_revision();

CREATE TABLE atelier.admin_sessions (
  provider_session_id uuid PRIMARY KEY,
  subject uuid NOT NULL REFERENCES atelier.admin_memberships(subject),
  access_revision bigint NOT NULL CHECK (access_revision > 0),
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  expires_at timestamptz NOT NULL,
  idle_expires_at timestamptz NOT NULL,
  idle_seconds integer NOT NULL CHECK (idle_seconds > 0),
  revoked_at timestamptz,
  CHECK (expires_at > created_at AND idle_expires_at <= expires_at)
);
ALTER TABLE atelier.admin_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE atelier.admin_sessions FORCE ROW LEVEL SECURITY;
CREATE POLICY maintenance_owner ON atelier.admin_sessions TO CURRENT_USER USING (true) WITH CHECK (true);
CREATE POLICY own_session ON atelier.admin_sessions TO atelier_runtime
  USING (subject::text = current_setting('atelier.subject', true)
    AND provider_session_id::text = current_setting('atelier.session_id', true)
    AND current_setting('atelier.actor_kind', true) = 'admin'
    AND current_setting('atelier.assurance', true) = 'aal2')
  WITH CHECK (subject::text = current_setting('atelier.subject', true)
    AND provider_session_id::text = current_setting('atelier.session_id', true)
    AND current_setting('atelier.actor_kind', true) = 'admin'
    AND current_setting('atelier.assurance', true) = 'aal2');
GRANT SELECT, UPDATE(revoked_at) ON atelier.admin_sessions TO atelier_runtime;
CREATE FUNCTION atelier.session_revocation() RETURNS trigger LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  IF OLD.revoked_at IS NOT NULL AND NEW.revoked_at IS DISTINCT FROM OLD.revoked_at THEN
    RAISE EXCEPTION 'Revoked session cannot be revived' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER session_revocation BEFORE UPDATE ON atelier.admin_sessions
  FOR EACH ROW EXECUTE FUNCTION atelier.session_revocation();

CREATE FUNCTION atelier.authorized_admin() RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT current_setting('atelier.actor_kind', true) = 'admin'
    AND current_setting('atelier.assurance', true) = 'aal2'
    AND COALESCE(NULLIF(current_setting('atelier.jwt_exp', true), ''), '0')::numeric > EXTRACT(epoch FROM statement_timestamp())
    AND EXISTS (
      SELECT 1 FROM atelier.admin_memberships m
      JOIN atelier.admin_sessions s ON s.subject = m.subject AND s.access_revision = m.access_revision
      JOIN auth.sessions p ON p.id = s.provider_session_id AND p.user_id = m.subject
      WHERE m.subject::text = current_setting('atelier.subject', true)
        AND s.provider_session_id::text = current_setting('atelier.session_id', true)
        AND m.revoked_at IS NULL AND s.revoked_at IS NULL
        AND p.created_at >= m.sessions_valid_after
        AND s.expires_at > statement_timestamp() AND s.idle_expires_at > statement_timestamp()
    )
$$;
REVOKE ALL ON FUNCTION atelier.authorized_admin() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION atelier.authorized_admin() TO atelier_runtime;
DROP POLICY active_admin ON atelier.audit_events;
CREATE POLICY active_admin ON atelier.audit_events TO atelier_runtime
  USING (atelier.authorized_admin())
  WITH CHECK (atelier.authorized_admin() AND actor_subject::text = current_setting('atelier.subject', true));
-- Definer access mutations may append the verified actor's event, never edit history.
CREATE POLICY definer_audit_append ON atelier.audit_events FOR INSERT TO CURRENT_USER
  WITH CHECK (atelier.authorized_admin() AND actor_subject::text = current_setting('atelier.subject', true));

CREATE FUNCTION atelier.activate_admin_session(lifetime_seconds integer, idle_seconds integer, mfa_freshness_seconds integer) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE m atelier.admin_memberships; activated_at timestamptz;
BEGIN
  IF lifetime_seconds <= 0 OR idle_seconds <= 0 OR idle_seconds > lifetime_seconds OR mfa_freshness_seconds <= 0 THEN
    RAISE EXCEPTION 'Invalid session policy' USING ERRCODE = '22023';
  END IF;
  SELECT * INTO m FROM atelier.admin_memberships
    WHERE subject::text = current_setting('atelier.subject', true) AND revoked_at IS NULL FOR SHARE;
  IF m.subject IS NULL OR current_setting('atelier.actor_kind', true) IS DISTINCT FROM 'admin'
    OR current_setting('atelier.assurance', true) IS DISTINCT FROM 'aal2'
    OR COALESCE(NULLIF(current_setting('atelier.jwt_exp', true), ''), '0')::numeric <= EXTRACT(epoch FROM clock_timestamp())
    OR COALESCE(NULLIF(current_setting('atelier.mfa_at', true), ''), '0')::numeric < EXTRACT(epoch FROM clock_timestamp()) - mfa_freshness_seconds
    OR COALESCE(NULLIF(current_setting('atelier.mfa_at', true), ''), '0')::numeric <= EXTRACT(epoch FROM m.sessions_valid_after)
    OR NOT EXISTS (SELECT 1 FROM auth.sessions p WHERE p.user_id = m.subject
      AND p.id::text = current_setting('atelier.session_id', true) AND p.created_at >= m.sessions_valid_after)
  THEN RETURN false; END IF;
  activated_at := clock_timestamp();
  INSERT INTO atelier.admin_sessions(provider_session_id, subject, access_revision, created_at, expires_at, idle_expires_at, idle_seconds)
    VALUES (current_setting('atelier.session_id')::uuid, m.subject, m.access_revision, activated_at,
      activated_at + make_interval(secs => lifetime_seconds),
      activated_at + make_interval(secs => idle_seconds), idle_seconds)
    ON CONFLICT DO NOTHING;
  RETURN atelier.authorized_admin();
END $$;
REVOKE ALL ON FUNCTION atelier.activate_admin_session(integer, integer, integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION atelier.activate_admin_session(integer, integer, integer) TO atelier_runtime;

CREATE FUNCTION atelier.touch_admin_session() RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF NOT atelier.authorized_admin() THEN RETURN false; END IF;
  UPDATE atelier.admin_sessions SET idle_expires_at = LEAST(expires_at, clock_timestamp() + make_interval(secs => idle_seconds))
    WHERE provider_session_id::text = current_setting('atelier.session_id', true) AND revoked_at IS NULL;
  RETURN true;
END $$;
REVOKE ALL ON FUNCTION atelier.touch_admin_session() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION atelier.touch_admin_session() TO atelier_runtime;

-- Access identities only: no catalogue, order or project workflow is introduced.
CREATE TABLE atelier.protected_resources (
  id uuid PRIMARY KEY, access_revision bigint NOT NULL DEFAULT 1 CHECK (access_revision > 0), revoked_at timestamptz
);
CREATE TABLE atelier.access_grants (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  resource_id uuid NOT NULL REFERENCES atelier.protected_resources(id),
  access_revision bigint NOT NULL CHECK (access_revision > 0),
  token_hash text NOT NULL UNIQUE CHECK (token_hash ~ '^[a-f0-9]{64}$'),
  purpose text NOT NULL CHECK (purpose = 'project-access'),
  permissions text[] NOT NULL CHECK (cardinality(permissions) > 0 AND permissions <@ ARRAY['read','upload']::text[]),
  expires_at timestamptz NOT NULL, revoked_at timestamptz, consumed_at timestamptz
);
CREATE TABLE atelier.resource_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), grant_id uuid NOT NULL REFERENCES atelier.access_grants(id),
  token_hash text NOT NULL UNIQUE CHECK (token_hash ~ '^[a-f0-9]{64}$'),
  expires_at timestamptz NOT NULL, revoked_at timestamptz
);
ALTER TABLE atelier.protected_resources ENABLE ROW LEVEL SECURITY;
ALTER TABLE atelier.protected_resources FORCE ROW LEVEL SECURITY;
CREATE POLICY maintenance_owner ON atelier.protected_resources TO CURRENT_USER USING (true) WITH CHECK (true);
CREATE FUNCTION atelier.resource_revision() RETURNS trigger LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  IF NEW.revoked_at IS NOT NULL AND NEW.revoked_at IS DISTINCT FROM OLD.revoked_at THEN
    NEW.access_revision := GREATEST(NEW.access_revision, OLD.access_revision + 1);
  END IF;
  IF NEW.access_revision < OLD.access_revision THEN RAISE EXCEPTION 'Resource revision cannot decrease' USING ERRCODE = '23514'; END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER resource_revision BEFORE UPDATE ON atelier.protected_resources
  FOR EACH ROW EXECUTE FUNCTION atelier.resource_revision();
ALTER TABLE atelier.access_grants ENABLE ROW LEVEL SECURITY;
ALTER TABLE atelier.access_grants FORCE ROW LEVEL SECURITY;
CREATE POLICY maintenance_owner ON atelier.access_grants TO CURRENT_USER USING (true) WITH CHECK (true);
ALTER TABLE atelier.resource_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE atelier.resource_sessions FORCE ROW LEVEL SECURITY;
CREATE POLICY maintenance_owner ON atelier.resource_sessions TO CURRENT_USER USING (true) WITH CHECK (true);
CREATE TRIGGER grant_revocation BEFORE UPDATE ON atelier.access_grants
  FOR EACH ROW EXECUTE FUNCTION atelier.session_revocation();
CREATE TRIGGER resource_session_revocation BEFORE UPDATE ON atelier.resource_sessions
  FOR EACH ROW EXECUTE FUNCTION atelier.session_revocation();

CREATE FUNCTION atelier.authorized_resource(resource uuid, permission text) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT atelier.authorized_admin() OR (
    current_setting('atelier.actor_kind', true) = 'resource'
    AND resource::text = current_setting('atelier.resource_id', true)
    AND EXISTS (SELECT 1 FROM atelier.resource_sessions s
      JOIN atelier.access_grants g ON g.id = s.grant_id
      JOIN atelier.protected_resources r ON r.id = g.resource_id AND r.access_revision = g.access_revision
      WHERE s.token_hash = current_setting('atelier.session_hash', true) AND r.id = resource
        AND g.purpose = 'project-access' AND permission = ANY(g.permissions)
        AND r.revoked_at IS NULL AND g.revoked_at IS NULL AND s.revoked_at IS NULL
        AND g.consumed_at IS NOT NULL AND g.expires_at > statement_timestamp() AND s.expires_at > statement_timestamp())
  )
$$;
REVOKE ALL ON FUNCTION atelier.authorized_resource(uuid,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION atelier.authorized_resource(uuid,text) TO atelier_runtime;

CREATE FUNCTION atelier.issue_resource_grant(resource uuid, link_hash text, permissions text[], expires_at timestamptz) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE revision bigint; result uuid;
BEGIN
  IF NOT COALESCE(atelier.authorized_admin(), false) THEN RAISE insufficient_privilege; END IF;
  SELECT r.access_revision INTO revision FROM atelier.protected_resources r WHERE r.id = resource AND r.revoked_at IS NULL FOR SHARE;
  IF revision IS NULL OR expires_at <= clock_timestamp() THEN RAISE EXCEPTION 'Invalid grant' USING ERRCODE = '22023'; END IF;
  INSERT INTO atelier.access_grants(resource_id, access_revision, token_hash, purpose, permissions, expires_at)
    VALUES(resource, revision, link_hash, 'project-access', permissions, expires_at) RETURNING id INTO result;
  RETURN result;
END $$;
REVOKE ALL ON FUNCTION atelier.issue_resource_grant(uuid,text,text[],timestamptz) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION atelier.issue_resource_grant(uuid,text,text[],timestamptz) TO atelier_runtime;

CREATE FUNCTION atelier.revoke_resource_access(resource uuid) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF NOT COALESCE(atelier.authorized_admin(), false) THEN RAISE insufficient_privilege; END IF;
  UPDATE atelier.protected_resources SET access_revision = access_revision + 1 WHERE id = resource;
  IF NOT FOUND THEN RETURN false; END IF;
  INSERT INTO atelier.audit_events(actor_subject,action,resource_id)
    VALUES(current_setting('atelier.subject')::uuid,'access.resource.revoke',resource);
  RETURN true;
END $$;
REVOKE ALL ON FUNCTION atelier.revoke_resource_access(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION atelier.revoke_resource_access(uuid) TO atelier_runtime;

CREATE FUNCTION atelier.exchange_resource_grant(link_hash text, session_hash text, session_expires_at timestamptz) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE g atelier.access_grants;
BEGIN
  SELECT grants.* INTO g FROM atelier.access_grants grants
    JOIN atelier.protected_resources r ON r.id = grants.resource_id AND r.access_revision = grants.access_revision
    WHERE grants.token_hash = link_hash AND grants.purpose = 'project-access'
      AND grants.revoked_at IS NULL AND grants.consumed_at IS NULL AND grants.expires_at > clock_timestamp()
      AND r.revoked_at IS NULL FOR UPDATE OF grants;
  IF g.id IS NULL OR session_expires_at <= clock_timestamp() THEN RETURN NULL; END IF;
  INSERT INTO atelier.resource_sessions(grant_id, token_hash, expires_at)
    VALUES(g.id, session_hash, LEAST(session_expires_at, g.expires_at));
  UPDATE atelier.access_grants SET consumed_at = clock_timestamp() WHERE id = g.id;
  RETURN g.resource_id;
END $$;
REVOKE ALL ON FUNCTION atelier.exchange_resource_grant(text,text,timestamptz) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION atelier.exchange_resource_grant(text,text,timestamptz) TO atelier_runtime;
