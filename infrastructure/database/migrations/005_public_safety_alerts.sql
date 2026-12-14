-- Read model only: publication/agency authorization stays with the regulator domain.
-- Keep all existing alert and scope data in the original domain tables.
CREATE INDEX public_safety_alerts_by_id ON ochuko.safety_alerts(id)
WHERE status = 'published';

CREATE VIEW ochuko.public_safety_alerts WITH (security_barrier = true) AS
SELECT id, authority_id, title, message, severity, effective_at, expires_at, created_at
FROM ochuko.safety_alerts
WHERE status = 'published'
  AND effective_at <= now()
  AND (expires_at IS NULL OR expires_at > now());

-- Evidence, internal scope/stock identifiers and drafts are not public projection fields.
-- Do not hide published warnings based on billing or current agency account status.
REVOKE ALL ON ochuko.safety_alerts, ochuko.safety_alert_scopes FROM PUBLIC, ochuko_app;
REVOKE ALL ON ochuko.public_safety_alerts FROM PUBLIC, ochuko_app;
GRANT SELECT ON ochuko.public_safety_alerts TO ochuko_app;
