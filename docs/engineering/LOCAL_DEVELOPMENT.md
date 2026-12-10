# Local development

Use Git, nvm, Node 24.23.0, pnpm 10.34.9, and Docker Compose v2 with a running Docker engine. On a machine with no Node, install nvm and run the root README commands. PostgreSQL 16 with PostGIS is provided by Compose. The upstream PostGIS image is linux/amd64, so Docker on ARM hosts needs amd64 emulation. The development database listens on localhost port 5432. The isolated ephemeral database listens on 5433 and loses data when stopped or recreated.

| Task                              | Command                              | Expected result                           |
| --------------------------------- | ------------------------------------ | ----------------------------------------- |
| Start both databases              | `pnpm docker:up`                     | Both services healthy                     |
| Initialize development DB         | `pnpm db:migrate`                    | Migration ledger current                  |
| Load optional development fixture | `pnpm db:seed`                       | One synthetic test category               |
| Initialize test DB                | `pnpm db:migrate --test`             | Ledger current in ochuko_test             |
| Start API only                    | `pnpm --filter @ochuko/api dev`      | API listens on port 3000                  |
| Start Metro only                  | `pnpm --filter @ochuko/mobile dev`   | Expo serves the React Native entry point  |
| Start both                        | `pnpm dev`                           | Turbo starts the API and Metro            |
| Inspect database readiness        | `pnpm --filter @ochuko/api db:ready` | Exit 0 after schema and connection checks |
| Stop databases                    | `pnpm docker:down`                   | Development named volume retained         |

Update port settings in the root `.env` and the matching URLs in `apps/api/.env` if ports are occupied. On an existing named volume, changing `POSTGRES_PASSWORD` in the local env file does not change database passwords. Check `docker compose logs db test-db` for extension or initialization failures. The migration command uses a privileged database connection. The API uses the restricted `ochuko_app` connection.

## Mobile

For a simulator or device, install Android Studio and its SDK or Xcode and a simulator. Run the command for your platform from the repository root.

```sh
# Set EXPO_PUBLIC_API_URL=http://10.0.2.2:3000 in apps/mobile/.env first.
OCHUKO_LOCAL_HTTP=1 pnpm --filter @ochuko/mobile android

# Set EXPO_PUBLIC_API_URL=http://127.0.0.1:3000 in apps/mobile/.env first.
OCHUKO_LOCAL_HTTP=1 pnpm --filter @ochuko/mobile ios
```

The HTTP flag configures development native builds only. Rebuild native projects after changing this flag. For a physical device, use your development machine’s LAN address on a trusted network or an approved HTTPS development endpoint. Device and Metro must reach each other. Release builds use HTTPS. The Expo public URL is embedded in the bundle and must never contain credentials. The package and bundle IDs are provisional until store setup.

```sh
curl -i http://127.0.0.1:3000/v1/public/verify/local-fixture
```

Expect HTTP 503, `Content-Type: application/problem+json` and the `verification_unavailable` code. The mobile screen should display “Verification temporarily unavailable”. A connection error indicates that the selected device cannot reach the configured host or that the API did not start. Mobile uses an eight-second timeout and gives the user a retry path via the same Verify button.

## Explore the API with Swagger UI

Start NestJS using `pnpm --filter @ochuko/api dev`, then open [http://localhost:3000/docs](http://localhost:3000/docs). The development environment serves Swagger UI and the maintained contract at `/docs/openapi.json`. Try it out targets the API origin you opened, including a custom local port.

Expand `GET /v1/public/verify/{code}`, choose Try it out, enter `local-fixture` as the code and select Execute. Expect the documented 503 Problem response while the foundation lacks authoritative verification data. Swagger displays the full draft inventory. Routes that have not been implemented can return 404. For implemented protected operations, use Authorize to supply a local development bearer token.

The documentation reads `contracts/openapi/openapi.yaml` when the API starts. Restart NestJS after editing the contract. The served development copy uses a relative server URL so requests reach localhost instead of the placeholder hosts. The maintained contract file stays the source of truth. Documentation routes are enabled only with `NODE_ENV=development`.
