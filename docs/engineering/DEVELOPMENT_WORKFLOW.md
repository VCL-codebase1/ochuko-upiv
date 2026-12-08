# Development workflow

1. Branch from current `main` and run `pnpm install --frozen-lockfile`.
2. If the wire contract changes, update OpenAPI, regenerate the package client and add request/response coverage.
3. For a schema change, add a new numbered migration and run it on both local and isolated databases. Keep destructive changes behind a backward-compatible migration sequence.
4. Run `pnpm format`, `pnpm lint`, `pnpm typecheck`, `pnpm test` and `pnpm build`.
5. Open a PR. Include the command results, migration rollout and rollback plan, and explicit decisions where needed. Add review for relevant domain ownership.

Formatting runs through Prettier, linting through ESLint and TypeScript uses strict mode across all workspaces. Turbo orchestrates packages with persistent `dev` tasks and caches build outputs. The repository uses CI as the shared gate. Developers can run the same checks before committing without a local hook dependency.
