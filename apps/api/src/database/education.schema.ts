import { pgSchema, uuid, text, integer, timestamp } from 'drizzle-orm/pg-core';
const ochuko = pgSchema('ochuko');
// Read-only projection; SQL migration 003 owns publication rules and grants.
export const publishedConsumerEducation = ochuko
  .view('published_consumer_education', {
    id: uuid('id').notNull(),
    topic: text('topic').notNull(),
    locale: text('locale').notNull(),
    version: integer('version').notNull(),
    title: text('title').notNull(),
    body: text('body').notNull(),
    publishedAt: timestamp('published_at', { withTimezone: true }).notNull(),
  })
  .existing();
