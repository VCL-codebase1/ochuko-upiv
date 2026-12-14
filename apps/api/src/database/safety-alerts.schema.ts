import { pgSchema, uuid, text, timestamp } from 'drizzle-orm/pg-core';
const ochuko = pgSchema('ochuko');
// Migration 005 owns the public projection and grants; publishing belongs to BE-1.
export const publicSafetyAlerts = ochuko
  .view('public_safety_alerts', {
    id: uuid('id').notNull(),
    authorityId: uuid('authority_id').notNull(),
    title: text('title').notNull(),
    message: text('message').notNull(),
    severity: text('severity').notNull(),
    effectiveAt: timestamp('effective_at', { withTimezone: true }).notNull(),
    expiresAt: timestamp('expires_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull(),
  })
  .existing();
