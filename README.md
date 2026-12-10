# Ochuko-UPIV

Ochuko is a product authentication, traceability and consumer protection platform. This repository contains the React Native app, NestJS API, draft OpenAPI contract, PostgreSQL schema and deployment tooling. The current public verification screen accepts a code without an account. The API returns verification unavailable until authoritative records and the signing profile are integrated.

## Quick start

Install nvm and Docker with the Compose plugin, then run these commands from the repository root. [nvm installation](https://github.com/nvm-sh/nvm)

```sh
nvm install
nvm use
npm install --global pnpm@10.34.9
pnpm install --frozen-lockfile
cp .env.example .env
cp apps/api/.env.example apps/api/.env
cp apps/mobile/.env.example apps/mobile/.env
pnpm docker:up
pnpm db:migrate
pnpm db:migrate --test
pnpm dev
```

Once NestJS is running, open [Swagger UI](http://localhost:3000/docs) to view the contract and test implemented routes.

For Android, set the mobile URL to `http://10.0.2.2:3000`. For iOS Simulator, retain `http://127.0.0.1:3000`. See the local guide for native builds and phones. In another terminal, run `pnpm test`, `pnpm api:lint` and `pnpm api:check-generated`.

- `apps/api` contains the modular monolith and its HTTP and database tests.
- `apps/mobile` contains the Expo React Native app and Maestro smoke flow.
- `packages` contains the typed contract client and shared TypeScript configuration.
- `contracts` contains the active OpenAPI draft, immutable comparison baseline and source registers.
- `infrastructure` contains PostgreSQL migrations, the API image and deployment templates.
- `docs` contains source reconciliation, architecture, development and operations guidance.

[Implementation assessment](docs/engineering/IMPLEMENTATION_ASSESSMENT.md) · [Local development](docs/engineering/LOCAL_DEVELOPMENT.md) · [Testing](docs/engineering/TESTING_STRATEGY.md) · [CTO delivery report](docs/engineering/DELIVERY_REPORT.md)
