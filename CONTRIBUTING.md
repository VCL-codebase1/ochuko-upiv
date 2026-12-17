# Contributing to Ochuko

Use `dev` for integration and keep `main` ready for release. Create each short-lived branch from `dev` and open a PR back into `dev` with test evidence. Open release PRs from this repository’s `dev` into `main`. Both branches require approval from engineering lead @micha-tech and passing `quality`, `integration` and `security` checks. Review API, data, privacy and deployment impact in the PR.

Change OpenAPI before changing the wire behavior. Regenerate and commit the API client with the contract. Add a migration for every database schema change and update the corresponding Drizzle query mapping in the same PR. Keep migration history immutable after it has been applied. Use only synthetic fixtures in local development and tests. Keep credentials and private keys in approved secret stores and out of commits, logs and screenshots.

Run `pnpm lint`, `pnpm format:check`, `pnpm typecheck`, `pnpm test` and `pnpm build` on changes to the foundation. See the [development workflow](docs/engineering/DEVELOPMENT_WORKFLOW.md) for contract changes and branches.

AI agents MUST read [AGENTS.md](AGENTS.md) and [Ochuko AI-Agent Governance](docs/engineering/OCHUKO-AI-AGENT-GOVERNANCE.md) before making changes. Non-trivial work links a completed [implementation plan](docs/templates/ochuko-implementation-plan.md) and [implementation report](docs/templates/ochuko-implementation-report.md) in the PR.
