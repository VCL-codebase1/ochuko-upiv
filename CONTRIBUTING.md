# Contributing to Ochuko

Keep `main` production-ready. Create a focused feature branch and open a pull request with test evidence. Review API, data, privacy and deployment impact in the PR. Require CI’s `quality`, `integration` and `security` checks and at least one reviewer through the repository ruleset. Configure these settings after the GitHub remote exists.

Change OpenAPI before changing the wire behavior. Regenerate and commit the API client with the contract. Add a migration for every database schema change. Keep migration history immutable after it has been applied. Use only synthetic fixtures in local development and tests. Keep credentials and private keys in approved secret stores and out of commits, logs and screenshots.

Run `pnpm lint`, `pnpm format:check`, `pnpm typecheck`, `pnpm test` and `pnpm build` on changes to the foundation. See the [development workflow](docs/engineering/DEVELOPMENT_WORKFLOW.md) for contract changes and branches.
