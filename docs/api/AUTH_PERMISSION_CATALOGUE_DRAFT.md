# Permission catalogue — draft proposal (NOT APPROVED)

Status: **proposal only**. The approved v1.1 permission catalogue referenced by the implementation assessment was not supplied. Nothing in this document is seeded, granted to a role, or used to authorize a mounted route. [ADR 0003](../decisions/0003-ochuko-owned-identity.md) requires domain-owner approval before the first protected domain route is enabled.

## Proposed codes

| Code                  | Scope               | Intended use                                                                      |
| --------------------- | ------------------- | --------------------------------------------------------------------------------- |
| `organizations:read`  | organization        | Read the selected organization's profile, facilities and notification preferences |
| `organizations:write` | organization        | Update organization profile and onboarding submission                             |
| `members:read`        | organization        | List memberships and assigned roles                                               |
| `members:write`       | organization        | Invite, change roles and revoke memberships                                       |
| `products:read`       | organization        | List and read products in the selected organization                               |
| `products:write`      | organization        | Create and update products and versions                                           |
| `batches:read`        | organization        | List and read production batches                                                  |
| `batches:write`       | organization        | Create and mutate production batches                                              |
| `reports:read`        | organization/agency | Read submitted reports and investigation cases                                    |
| `reports:write`       | organization/agency | Assign, decide and close investigations                                           |
| `admin:roles:read`    | platform            | Read platform roles and permission catalogue                                      |
| `admin:review:write`  | platform            | Create controlled onboarding reviews and decisions                                |

## Authorization rules

- Permissions are resolved server-side from `organization_memberships` -> `membership_roles` -> `role_permissions` -> `permissions` on every request, never from access-token claims.
- The organization identifier must come from the verified membership for that request. A request-body or header organization identifier is never trusted.
- A session must be live (not revoked, not expired), its user active, and the membership active before any permission is considered.
- Platform-scope permissions require an approved platform role and must not satisfy organization-scope checks.
- Missing permission, inactive membership, foreign organization and inactive session fail closed as `403`/`401` without revealing whether the organization exists.

## Outstanding decisions

1. Complete code list and naming convention.
2. Role-to-permission mapping and which roles are privileged.
3. Whether agency/facility/laboratory scopes narrow organization-scope permissions further.
4. Seed migration and ownership of catalogue changes.
5. Revalidation interval for cached membership/permission decisions (proposed: none; resolve per request).
6. Decommissioning/revocation semantics when a role is removed from a membership.

`ochuko.identity_membership_access` (migration 011) already implements the resolution rule above for a single verified session/user/organization tuple. It is prepared but unmounted; its permission strings are data, not a catalogue approval.
