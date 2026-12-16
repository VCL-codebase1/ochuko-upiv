# Auth wire contracts — draft proposal (NOT APPROVED)

Status: **proposal only**. These operations are present in `contracts/openapi/openapi.yaml` with `x-contract-status: draft-proposal` and `x-approval-required: CTO and domain owners`, and listed in `endpoint-register-draft.csv`. They are deliberately **not mounted** by the API. [ADR 0003](../decisions/0003-ochuko-owned-identity.md) requires approval before login/refresh/logout transport exists.

## Proposed operations

| Operation               | Request                                                  | Success             | Failure                           |
| ----------------------- | -------------------------------------------------------- | ------------------- | --------------------------------- |
| `POST /v1/auth/login`   | `LoginRequest` (`email`, `password`, optional `mfaCode`) | `200 TokenResponse` | `400`, `401`, `422`, `429`, `500` |
| `POST /v1/auth/refresh` | `RefreshRequest` (`refreshToken`)                        | `200 TokenResponse` | `400`, `401`, `409`, `429`, `500` |
| `POST /v1/auth/logout`  | optional `LogoutRequest`, Bearer access token            | `204`               | `401`, `429`, `500`               |

`TokenResponse` carries `accessToken`, `refreshToken`, `tokenType: Bearer` and `expiresIn` (<= 300 seconds). Refresh-token reuse returns `409` and revokes the whole session through `identity_rotate_refresh`; replay of a successful request uses the same `Idempotency-Key` semantics as the public write routes.

## Open decisions requiring approval

1. **Credential store.** `app_users` has no password verifier column. A migration must add a bounded credential table and a security-definer verification function before `login` can look up a hash. Passing a hash from the client is forbidden.
2. **MFA precedence.** Whether a correct password with no `mfaCode` returns `401` with `code: mfa_required`, and whether a partial session is created before MFA. The current session model has `mfa_verified_at`; the proposal assumes no session is issued until MFA succeeds.
3. **Error codes.** The shared `Problem` schema does not enumerate `code` values. Agree the exact codes for invalid credentials, MFA required, expired/reused refresh token and unknown principal.
4. **Response shape.** Whether `refresh` may issue a new refresh token on every call (proposed) and the exact `expiresIn` value.
5. **Logout scope.** Proposed: revoke only the session identified by the verified access token; ignore `refreshToken` if supplied. Confirm whether logout must revoke all sessions for the principal.
6. **Key provisioning.** `AUTH_ACCESS_PRIVATE_KEY_PEM` would be read from the deployment environment, never source control. Key ID, rotation overlap and JWKS publication need approval (see the draft `/.well-known/jwks.json` operation, which is also unmounted).
7. **Rate limits and abuse controls.** Confirm per-IP and per-principal limits for login/refresh independent of the global 30/minute throttler.
8. **Auditing.** Proposed: `auth.login.succeeded`, `auth.login.failed`, `auth.refresh.rotated`, `auth.refresh.reused`, `auth.logout` events written through a bounded security-definer function.

## Implementation state

Supporting primitives (`hashPassword`, `verifyPassword`, `issueAccessToken`, `verifyAccessToken`, refresh-token digesting, `IdentitySessions` rotation/revocation) and the strict request validators in `auth-requests.ts` are implemented and unit-tested as internal code. No HTTP route, credential-store migration, signing-key configuration or session-creation privilege is enabled. Regenerate the API client only after approval changes the contract status to `draft-baseline`.
