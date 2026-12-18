CREATE TABLE atelier.media_assets (
  id uuid PRIMARY KEY,
  resource_id uuid REFERENCES atelier.protected_resources(id),
  visibility text NOT NULL CHECK(visibility IN ('private','public')),
  object_key text NOT NULL UNIQUE,
  sha256 text NOT NULL CHECK(sha256 ~ '^[a-f0-9]{64}$'),
  byte_size integer NOT NULL CHECK(byte_size BETWEEN 1 AND 3000000),
  width integer NOT NULL CHECK(width BETWEEN 1 AND 1600),
  height integer NOT NULL CHECK(height BETWEEN 1 AND 1600),
  alt text NOT NULL CHECK(length(alt)<=500),
  CHECK((visibility='private' AND resource_id IS NOT NULL AND object_key=('private/'||resource_id::text||'/'||id::text||'.webp'))
    OR(visibility='public' AND resource_id IS NULL AND object_key=('public/'||id::text||'.webp')))
);
ALTER TABLE atelier.media_assets ENABLE ROW LEVEL SECURITY;
ALTER TABLE atelier.media_assets FORCE ROW LEVEL SECURITY;
CREATE POLICY maintenance_owner ON atelier.media_assets TO CURRENT_USER USING(true) WITH CHECK(true);
CREATE POLICY visible_media ON atelier.media_assets FOR SELECT TO atelier_runtime
  USING(visibility='public' OR atelier.authorized_resource(resource_id,'read'));
CREATE POLICY private_upload ON atelier.media_assets FOR INSERT TO atelier_runtime
  WITH CHECK(visibility='private' AND atelier.authorized_resource(resource_id,'upload'));
-- Publishing/changing a private asset is a later explicit workflow, never a visibility toggle.
GRANT SELECT, INSERT ON atelier.media_assets TO atelier_runtime;
