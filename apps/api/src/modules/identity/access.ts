export interface VerifiedMembership {
  principalId: string;
  organizationId: string;
  active: boolean;
  permissions: ReadonlySet<string>;
}

/** Membership inputs must come from server-side identity and membership lookups. */
export function canAccessOrganization(
  membership: VerifiedMembership | undefined,
  permission: string,
  resourceOrganizationId: string,
): boolean {
  return Boolean(
    membership?.active &&
    membership.organizationId === resourceOrganizationId &&
    membership.permissions.has(permission),
  );
}
