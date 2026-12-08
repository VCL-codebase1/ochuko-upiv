# Hostinger deployment runbook

The staging configuration assumes a Linux VPS with Docker Engine and Compose v2, verified SSH host keys, a DNS name and ports 80/443 available for Caddy. Confirm these with the account owner in hPanel, along with region, capacity, firewall, backups and private connectivity. The account and its entitlements were unavailable during foundation work. [Hostinger VPS documentation](https://www.hostinger.com/support/vps/)

Run Caddy and the API on the VPS. Use a separate PostgreSQL 16+ service with PostGIS over private or tightly allowlisted TLS connectivity. Give the database no public ingress. Store evidence and encrypted backups off-host. Use separate staging and production databases, credentials, DNS names and access policies. Use mobile distribution channels for device builds. A single VPS and a single database instance each represent a failure domain.

## Provision and deploy staging

1. In GitHub, keep `main` as the protected default branch and require CI and engineering lead approval on both `main` and `dev`. Create a protected `staging` environment with a reviewer. Set `OCHUKO_SSH_HOST`, `OCHUKO_SSH_USER`, `OCHUKO_SSH_KEY` and a pinned `OCHUKO_SSH_KNOWN_HOSTS` entry. Give the deploy identity a restricted key and access only to this project’s release path and container operations. Docker control is equivalent to privileged host access.
2. Install the deployment directory’s `compose.yaml`, `Caddyfile` and executable `deploy.sh` under `/srv/ochuko`. Copy its `.env.example` to `.env` and set the staging hostname. Configure the deploy identity’s pull-only GHCR access if the image is private.
3. Create non-owner role `ochuko_app` and the separate database migration identity. Install `pgcrypto`, `citext` and `postgis`. Set runtime `DATABASE_URL` in `/etc/ochuko/api.runtime.env` and the owner’s `MIGRATION_DATABASE_URL` in `/etc/ochuko/api.migrate.env`. Use restrictive file permissions. Require verified database TLS using the trusted CA and approved connection settings. Keep signing keys at the separate provider boundary.
4. Dispatch **Release API to staging** from `main` after CI passes. The workflow publishes an OCI image and sends the immutable digest to the staging host after environment approval. The deploy script takes a host lock, pulls the image, migrates, then starts Caddy and the API and waits for health. It attempts application rollback to the last successful digest if services fail to come up.
5. Validate deployment and inspect status and logs. Run the commands below on the host with the known digest recorded by deployment.

```sh
cd /srv/ochuko
export OCHUKO_API_IMAGE="$(cat current-image)"
docker compose ps
docker compose logs --tail=100 api edge
docker compose exec api node scripts/healthcheck.mjs
curl -i "https://${OCHUKO_STAGING_HOST:?Set staging hostname}/v1/public/verify/smoke-fixture"
```

Expect a valid certificate, a passing private readiness probe and a 503 Problem response for public verification. The health probe checks TCP and the database migration ledger. A successful readiness check therefore measures deployability of the foundation. Track API 5xx separately from the known foundation verification 503 when interpreting metrics. Set a bounded production logging retention policy and monitor database connections, disk usage, CPU, memory, synthetic uptime and backup failures. Keep production image and Caddy references pinned by digest during rollout planning.

## Diagnose and roll back

- **Process or TLS failure** — inspect `docker compose ps` and API/Caddy logs. Confirm DNS points to the server and firewall permits HTTP/TLS. Use correlation IDs to link request failures without exposing codes.
- **Database or migration failure** — check connection/TLS, migrations ledger, PostGIS and role membership. Run the migration container separately with `docker compose run --rm --no-deps migrate` and inspect the first failing statement. The old API stays in service if deployment stops before container replacement.
- **Bad deployment after startup** — identify the last known good digest from the GitHub release run and run `OCHUKO_API_IMAGE="$LAST_GOOD_IMAGE" docker compose up -d --wait api edge`. When validated, record the known good digest in `current-image`. Use this only with backward-compatible migrations.
- **Verification anomaly** — distinguish the foundation’s expected unavailable response from dependency degradation later. On launch track outcome counts, key IDs with verification failures, scan-rate trends, recall propagation and freshness. Never persist raw codes in telemetry.
- **Queue failure** — no queue runs in this foundation. Gate any future worker rollout on queue depth, age, retry and dead-letter runbooks.

## Production gates

- [ ] Approve and exercise the actual Hostinger topology, inbound firewall, restricted SSH and TLS.
- [ ] Measure recovery, restore and point-in-time recovery with isolated copies and approved RPO/RTO.
- [ ] Approve authority model, tenant and agency policies, verification rules, key custody and incident access.
- [ ] Run SLO/load, security, privacy and mobile native acceptance checks.
- [ ] Provision alerting, log retention, escalation and a protected production release environment.
