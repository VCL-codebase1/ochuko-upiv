import { pgSchema, uuid, text, integer, timestamp } from 'drizzle-orm/pg-core';
const ochuko = pgSchema('ochuko');
// SQL migration 004 owns publication decisions and grants; this projection is read-only.
export const publishedPrivacyNotices = ochuko
  .view('published_privacy_notices', {
    id: uuid('id').notNull(),
    locale: text('locale').notNull(),
    version: integer('version').notNull(),
    title: text('title').notNull(),
    body: text('body').notNull(),
    publishedAt: timestamp('published_at', { withTimezone: true }).notNull(),
  })
  .existing();
