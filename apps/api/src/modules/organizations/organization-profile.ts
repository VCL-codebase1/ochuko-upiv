import { eq } from 'drizzle-orm';
import { z } from 'zod';
import type { DatabaseSession } from '../../database/database.module';
import { organizations } from '../../database/schema';

export const organizationProfileFields = {
  id: organizations.id,
  legalName: organizations.legalName,
  displayName: organizations.displayName,
  organizationType: organizations.organizationType,
  onboardingStatus: organizations.onboardingStatus,
  registrationNumber: organizations.registrationNumber,
  countryCode: organizations.countryCode,
  evidenceLevel: organizations.evidenceLevel,
  createdAt: organizations.createdAt,
  updatedAt: organizations.updatedAt,
};
type OrganizationProfileRow = Pick<
  typeof organizations.$inferSelect,
  | 'id'
  | 'legalName'
  | 'displayName'
  | 'organizationType'
  | 'onboardingStatus'
  | 'registrationNumber'
  | 'countryCode'
  | 'evidenceLevel'
  | 'createdAt'
  | 'updatedAt'
>;
export function mapOrganizationProfile(row: OrganizationProfileRow) {
  return {
    id: row.id,
    legalName: row.legalName,
    type: row.organizationType,
    status: row.onboardingStatus,
    countryCode: row.countryCode,
    evidenceLevel: row.evidenceLevel,
    ...(row.displayName === null ? {} : { displayName: row.displayName }),
    ...(row.registrationNumber === null
      ? {}
      : { registrationNumber: row.registrationNumber }),
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}
/** Internal preparation only. BE-1 must authorize before supplying this tenant session. */
export async function getOrganization(
  session: DatabaseSession,
  organizationId: unknown,
) {
  const id = z.uuid().parse(organizationId);
  const [row] = await session
    .select(organizationProfileFields)
    .from(organizations)
    .where(eq(organizations.id, id))
    .limit(1);
  return row ? mapOrganizationProfile(row) : undefined;
}
