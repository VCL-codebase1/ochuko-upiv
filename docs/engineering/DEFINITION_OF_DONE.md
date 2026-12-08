# Definition of done

A foundation release requires a reproducible clean install, running local services, API startup, a native app launch, verified migrations and restore, Redocly lint/bundle, contract compatibility, reproducible API client generation, passing unit/integration/contract/mobile tests, a runnable device E2E baseline, successful GitHub Actions and deployed environment smoke checks. Keep secret scanning and dependency checks as merge gates.

For each domain feature, verify requirements and wire contracts, authenticated and public boundaries, tenant/agency access, validation, audit visibility, state transitions, retries and failure safety. Verify both current and previous data where schema compatibility is required. Measure performance and availability in the deployment topology. Record explicit skipped checks and who owns the remediation.

See the [delivery report](DELIVERY_REPORT.md) for the executed checks and unresolved release gates.
