import { pgSchema, text, timestamp } from 'drizzle-orm/pg-core';

export const mmcSchema = pgSchema('mmc');

export const platformMetadata = mmcSchema.table('platform_metadata', {
  key: text('key').primaryKey(),
  value: text('value').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

