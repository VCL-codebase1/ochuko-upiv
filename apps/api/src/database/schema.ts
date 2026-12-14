import {
  char,
  bigint,
  date,
  customType,
  integer,
  jsonb,
  pgSchema,
  smallint,
  text,
  timestamp,
  uuid,
  type AnyPgColumn,
} from 'drizzle-orm/pg-core';

// Query mappings mirror the SQL migrations, which own constraints, policies and DDL.
const ochuko = pgSchema('ochuko');
const citext = customType<{ data: string }>({ dataType: () => 'citext' });

export const organizations = ochuko.table('organizations', {
  id: uuid('id').defaultRandom().primaryKey(),
  legalName: text('legal_name').notNull(),
  displayName: text('display_name'),
  organizationType: text('organization_type', {
    enum: [
      'manufacturer',
      'importer',
      'distributor',
      'retailer',
      'wholesaler',
      'market_association',
      'laboratory',
      'regulator',
      'platform_partner',
    ],
  }).notNull(),
  registrationNumber: text('registration_number'),
  countryCode: char('country_code', { length: 2 }).notNull(),
  email: citext('email').notNull(),
  phone: text('phone'),
  website: text('website'),
  address: jsonb('address').$type<Record<string, unknown>>().notNull(),
  onboardingStatus: text('onboarding_status', {
    enum: [
      'draft',
      'submitted',
      'under_review',
      'approved',
      'rejected',
      'suspended',
      'withdrawn',
    ],
  })
    .default('draft')
    .notNull(),
  evidenceLevel: smallint('evidence_level').default(0).notNull(),
  approvedAt: timestamp('approved_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true })
    .defaultNow()
    .notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true })
    .defaultNow()
    .notNull(),
});

export const productCategories = ochuko.table('product_categories', {
  id: uuid('id').defaultRandom().primaryKey(),
  parentId: uuid('parent_id').references(
    (): AnyPgColumn => productCategories.id,
  ),
  code: text('code').notNull().unique(),
  name: jsonb('name').$type<Record<string, string>>().notNull(),
  status: text('status').default('active').notNull(),
});

export const products = ochuko.table('products', {
  id: uuid('id').defaultRandom().primaryKey(),
  ownerOrganizationId: uuid('owner_organization_id')
    .notNull()
    .references(() => organizations.id),
  manufacturerOrganizationId: uuid('manufacturer_organization_id')
    .notNull()
    .references(() => organizations.id),
  brandOwnerOrganizationId: uuid('brand_owner_organization_id').references(
    () => organizations.id,
  ),
  importerOrganizationId: uuid('importer_organization_id').references(
    () => organizations.id,
  ),
  categoryId: uuid('category_id')
    .notNull()
    .references(() => productCategories.id),
  subcategoryId: uuid('subcategory_id').references(() => productCategories.id),
  gtin: text('gtin'),
  countryOfOrigin: char('country_of_origin', { length: 2 }).notNull(),
  currentVersion: integer('current_version').default(1).notNull(),
  status: text('status', {
    enum: [
      'draft',
      'submitted',
      'under_review',
      'approved',
      'rejected',
      'suspended',
      'withdrawn',
    ],
  })
    .default('draft')
    .notNull(),
  evidenceLevel: smallint('evidence_level').default(0).notNull(),
  approvedAt: timestamp('approved_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true })
    .defaultNow()
    .notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true })
    .defaultNow()
    .notNull(),
});

export const productVersions = ochuko.table('product_versions', {
  id: uuid('id').defaultRandom().primaryKey(),
  productId: uuid('product_id')
    .notNull()
    .references(() => products.id),
  versionNumber: integer('version_number').notNull(),
  name: text('name').notNull(),
  brand: text('brand'),
  description: text('description'),
  packaging: jsonb('packaging')
    .$type<Record<string, unknown>>()
    .default({})
    .notNull(),
  composition: jsonb('composition').$type<unknown[]>().default([]).notNull(),
  ingredients: jsonb('ingredients').$type<string[]>().default([]).notNull(),
  allergens: jsonb('allergens').$type<string[]>().default([]).notNull(),
  warnings: jsonb('warnings').$type<string[]>().default([]).notNull(),
  storageInstructions: text('storage_instructions'),
  usageInstructions: text('usage_instructions'),
  declaredClaims: jsonb('declared_claims')
    .$type<Record<string, unknown>>()
    .default({})
    .notNull(),
  status: text('status', {
    enum: [
      'draft',
      'submitted',
      'under_review',
      'approved',
      'rejected',
      'superseded',
    ],
  })
    .default('draft')
    .notNull(),
  effectiveFrom: timestamp('effective_from', { withTimezone: true }),
  effectiveUntil: timestamp('effective_until', { withTimezone: true }),
  submittedAt: timestamp('submitted_at', { withTimezone: true }),
  approvedAt: timestamp('approved_at', { withTimezone: true }),
  // SQL owns the app_users FK; identity mappings are outside this read layer.
  createdBy: uuid('created_by'),
  createdAt: timestamp('created_at', { withTimezone: true })
    .defaultNow()
    .notNull(),
});

export const productionBatches = ochuko.table('production_batches', {
  id: uuid('id').defaultRandom().primaryKey(),
  ownerOrganizationId: uuid('owner_organization_id')
    .notNull()
    .references(() => organizations.id),
  productId: uuid('product_id')
    .notNull()
    .references(() => products.id),
  // SQL owns facility/user FKs; their domain mappings are outside this read layer.
  facilityId: uuid('facility_id'),
  batchNumber: text('batch_number').notNull(),
  manufactureDate: date('manufacture_date', { mode: 'string' }),
  expiryDate: date('expiry_date', { mode: 'string' }),
  plannedQuantity: bigint('planned_quantity', { mode: 'bigint' }).notNull(),
  status: text('status', {
    enum: [
      'draft',
      'submitted',
      'under_review',
      'released',
      'rejected',
      'suspended',
      'closed',
    ],
  })
    .default('draft')
    .notNull(),
  qualityReleasedBy: uuid('quality_released_by'),
  qualityReleasedAt: timestamp('quality_released_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true })
    .defaultNow()
    .notNull(),
});
