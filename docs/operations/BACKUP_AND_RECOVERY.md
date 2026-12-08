# Backup and recovery

Configure encrypted off-host PostgreSQL base backups plus WAL archiving for point-in-time recovery. The product document proposes a 60-minute RTO and a 5-minute RPO for recoverable operational data. Confirm objectives with the CTO and measure them in staging. A scheduled logical dump is useful for inspection and restores, but its interval bounds potential data loss. VPS snapshots complement PostgreSQL-aware backups.

Use an approved backup role and restrictive destination. Put access configuration in a protected service file or approved secret manager. Keep dumps, database credentials and signing keys outside the repository. Take a pre-migration logical backup before destructive schema changes. Include extension versions, roles and ACLs in recovery configuration or encrypted cluster metadata backups.

```sh
umask 077
pg_dump --format=custom --file=ochuko-staging.dump "service=ochuko_staging_backup"
pg_restore --list ochuko-staging.dump
pg_restore --exit-on-error --dbname="service=ochuko_disposable_restore" ochuko-staging.dump
psql "service=ochuko_disposable_restore" -v ON_ERROR_STOP=1 \
  -c 'SELECT name FROM ochuko_migrations.applied ORDER BY name' \
  -c 'SELECT PostGIS_Lib_Version()'
```

The restore target must be empty and isolated from live traffic. Test restoration of application privileges, product history and recalls, rebuild the verification projection, and prove that current trust data is available before restoring service. For point-in-time recovery, preserve incident evidence, recover a separate cluster using the base backup and WAL, reconcile events after the chosen recovery point, then obtain operational approval before cutover. Log duration, restore point, schema version and discrepancies. Verify public fail-closed behavior while recovery is underway.
