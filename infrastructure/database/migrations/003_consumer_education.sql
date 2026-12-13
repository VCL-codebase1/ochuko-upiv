-- Reviewed content is published through controlled SQL changes, never the API role.
-- Revisions are append-only; publish/withdraw by inserting a new revision.
CREATE TABLE ochuko.consumer_education_revisions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  topic text NOT NULL CHECK (topic IN ('scan', 'interpret', 'report', 'limitations')),
  locale text NOT NULL CHECK (locale IN ('en', 'pcm', 'yo', 'ha', 'ig')),
  version integer NOT NULL CHECK (version > 0),
  status text NOT NULL CHECK (status IN ('draft', 'published', 'withdrawn')),
  title text NOT NULL CHECK (length(trim(title)) BETWEEN 1 AND 200),
  body text NOT NULL CHECK (length(trim(body)) BETWEEN 1 AND 12000),
  published_at timestamptz,
  approval_reference text,
  recorded_by text NOT NULL DEFAULT current_user,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (topic, locale, version),
  CHECK (status = 'draft' OR
    (published_at IS NOT NULL AND length(trim(approval_reference)) > 0
      AND approval_reference IS NOT NULL))
);

CREATE INDEX education_publication_lookup
ON ochuko.consumer_education_revisions (locale, topic, version DESC)
WHERE status IN ('published', 'withdrawn');

CREATE FUNCTION ochuko.prevent_education_revision_mutation() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog AS $$
BEGIN
  RAISE EXCEPTION 'Education revisions are append-only';
END;
$$;
REVOKE ALL ON FUNCTION ochuko.prevent_education_revision_mutation() FROM PUBLIC;
CREATE TRIGGER education_revision_immutable
BEFORE UPDATE OR DELETE ON ochuko.consumer_education_revisions
FOR EACH ROW EXECUTE FUNCTION ochuko.prevent_education_revision_mutation();

-- Select the latest effective publication decision before filtering withdrawal,
-- so withdrawing content cannot resurrect an older publication.
CREATE VIEW ochuko.published_consumer_education WITH (security_barrier = true) AS
SELECT id, topic, locale, version, title, body, published_at
FROM (
  SELECT DISTINCT ON (topic, locale)
    id, topic, locale, version, title, body, published_at, status
  FROM ochuko.consumer_education_revisions
  WHERE status IN ('published', 'withdrawn') AND published_at <= now()
  ORDER BY topic, locale, version DESC
) AS latest
WHERE status = 'published';

REVOKE ALL ON ochuko.consumer_education_revisions FROM PUBLIC, ochuko_app;
REVOKE ALL ON ochuko.published_consumer_education FROM PUBLIC, ochuko_app;
GRANT SELECT ON ochuko.published_consumer_education TO ochuko_app;
