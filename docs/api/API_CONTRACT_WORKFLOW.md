# API contract workflow

Edit `contracts/openapi/openapi.yaml`. It is the maintained OpenAPI 3.1.1 wire draft imported from the design pack. The 119-operation baseline uses internal references and YAML anchors. Keep one source file while that is practical. Split by domain only with a bundled release artifact and a compatibility check of both bundled revisions. The supplied v1.1 wire file was not attached.

```sh
pnpm api:lint
pnpm api:bundle
pnpm api:generate
pnpm api:register
pnpm api:check-generated
pnpm api:check-register
pnpm api:diff
pnpm test:contract
```

`contracts/openapi/reference/endpoint-register.csv` is generated from the maintained OpenAPI contract. Run `pnpm api:register` after contract edits and commit the resulting CSV. CI runs `pnpm api:check-register` without changing files and rejects missing, extra or changed rows. It checks all nine columns: method, path, operation ID, tags, summary, deduplicated SRD references, authentication, request schema references and successful response schema references. Multiple values use semicolons; inline schemas are labeled `(inline)`. The register describes the contract inventory, not implementation status. Change payload designs in OpenAPI first, then regenerate the register and client types.

Install oasdiff 1.42.0 from its [official releases](https://github.com/oasdiff/oasdiff/releases/tag/v1.42.0). Locally `pnpm api:diff` compares against the supplied draft snapshot. Pass an alternate baseline path as the first argument. CI compares to the target branch’s active contract for an existing API. Breaking changes block CI. Obtain an explicit CTO/API owner decision and introduce the new wire version alongside the supported version, or handle a deliberately approved baseline transition through the repository owners and protected ruleset.

The generated TypeScript package uses openapi-typescript and openapi-fetch. React Native imports its typed client. Keep generated files in source control. Verify HTTP responses with Supertest against the bundled OpenAPI schema. A lint pass alone is insufficient. Redocly reports inherited draft warnings for unused components and proprietary license metadata. The archive examples at `contracts/openapi/reference/examples` are source evidence. The unavailable example is a verification outcome object, while the implemented HTTP 503 uses the documented Problem schema. Resolve example intent with Product before promoting the full contract.
