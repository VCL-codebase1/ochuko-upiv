-- Privacy copy requires Data Protection / Legal approval (SRD OD-007).
-- Publish or withdraw through reviewed SQL inserts, never through the API role.
CREATE TABLE ochuko.privacy_notice_revisions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  locale text NOT NULL CHECK (locale IN ('en', 'pcm', 'yo', 'ha', 'ig')),
  version integer NOT NULL CHECK (version > 0),
  status text NOT NULL CHECK (status IN ('draft', 'published', 'withdrawn')),
  title text NOT NULL CHECK (length(trim(title)) BETWEEN 1 AND 200),
  body text NOT NULL CHECK (length(trim(body)) BETWEEN 1 AND 24000),
  published_at timestamptz,
  approval_reference text,
  recorded_by text NOT NULL DEFAULT current_user,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (locale, version),
  CHECK (status = 'draft' OR
    (published_at IS NOT NULL AND approval_reference IS NOT NULL
      AND length(trim(approval_reference)) > 0))
);

CREATE INDEX privacy_notice_publication_lookup
ON ochuko.privacy_notice_revisions (locale, version DESC)
WHERE status IN ('published', 'withdrawn');

CREATE FUNCTION ochuko.prevent_privacy_notice_mutation() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog AS $$
BEGIN
  RAISE EXCEPTION 'Privacy notice revisions are append-only';
END;
$$;
REVOKE ALL ON FUNCTION ochuko.prevent_privacy_notice_mutation() FROM PUBLIC;
CREATE TRIGGER privacy_notice_immutable
BEFORE UPDATE OR DELETE ON ochuko.privacy_notice_revisions
FOR EACH ROW EXECUTE FUNCTION ochuko.prevent_privacy_notice_mutation();

-- Withdrawal is applied after picking the latest effective decision to avoid
-- reviving an older policy. Drafts and future decisions cannot replace it yet.
CREATE VIEW ochuko.published_privacy_notices WITH (security_barrier = true) AS
SELECT id, locale, version, title, body, published_at
FROM (
  SELECT DISTINCT ON (locale)
    id, locale, version, title, body, published_at, status
  FROM ochuko.privacy_notice_revisions
  WHERE status IN ('published', 'withdrawn') AND published_at <= now()
  ORDER BY locale, version DESC
) AS latest
WHERE status = 'published';

REVOKE ALL ON ochuko.privacy_notice_revisions FROM PUBLIC, ochuko_app;
REVOKE ALL ON ochuko.published_privacy_notices FROM PUBLIC, ochuko_app;
GRANT SELECT ON ochuko.published_privacy_notices TO ochuko_app;
