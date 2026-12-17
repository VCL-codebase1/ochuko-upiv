# Development workflow

1. Branch from current `dev` and run `pnpm install --frozen-lockfile`.
2. If the wire contract changes, update OpenAPI, regenerate the package client and add request/response coverage.
3. For a schema change, add a new numbered SQL migration, update the affected Drizzle mappings and run the migration and mapping alignment tests on the isolated database. Keep destructive changes behind a backward-compatible migration sequence.
4. Run `pnpm format`, `pnpm lint`, `pnpm typecheck`, `pnpm test` and `pnpm build`.
5. Open a PR into `dev`. Include the command results, migration rollout and rollback plan, and explicit decisions where needed. The engineering lead reviews and approves the PR before it merges.

Open a release PR from `dev` to `main` when the integrated changes are ready. Use a merge commit for the release PR to keep `dev` as part of the release history. Both long-lived branches require the engineering lead’s approval and passing CI. Arrange for another team member to open the release PR so the lead can review it.

AI-agent changes follow [AGENTS.md](../../AGENTS.md) and [Ochuko AI-Agent Governance](OCHUKO-AI-AGENT-GOVERNANCE.md); non-trivial work links a completed plan and report from `docs/templates/`.

Formatting runs through Prettier, linting through ESLint and TypeScript uses strict mode across all workspaces. Turbo orchestrates packages with persistent `dev` tasks and caches build outputs. The repository uses CI as the shared gate. Developers can run the same checks before committing without a local hook dependency.
