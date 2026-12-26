import { jsonb, pgSchema, primaryKey, text, timestamp, uniqueIndex } from 'drizzle-orm/pg-core';

export const mmcSchema = pgSchema('mmc');

export const platformMetadata = mmcSchema.table('platform_metadata', {
  key: text('key').primaryKey(),
  value: text('value').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const identityAccounts = mmcSchema.table('identity_accounts', {
  id: text('id').primaryKey(),
  kind: text('kind').notNull(),
  status: text('status').notNull(),
  displayName: text('display_name').notNull(),
  email: text('email'),
  phone: text('phone'),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});

export const identitySubjects = mmcSchema.table('identity_subjects', {
  issuer: text('issuer').notNull(),
  subject: text('subject').notNull(),
  accountId: text('account_id').notNull().references(() => identityAccounts.id),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
}, (table) => ({
  subjectKey: primaryKey({ columns: [table.issuer, table.subject] }),
  accountUnique: uniqueIndex('identity_subjects_account_unique').on(table.accountId),
}));

export const accountRoles = mmcSchema.table('account_roles', {
  accountId: text('account_id').notNull().references(() => identityAccounts.id),
  role: text('role').notNull(),
  grantedBy: text('granted_by'),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  revokedAt: timestamp('revoked_at', { withTimezone: true }),
}, (table) => ({
  roleKey: primaryKey({ columns: [table.accountId, table.role] }),
}));

export const accountDelegations = mmcSchema.table('account_delegations', {
  id: text('id').primaryKey(),
  grantorAccountId: text('grantor_account_id').notNull().references(() => identityAccounts.id),
  granteeAccountId: text('grantee_account_id').notNull().references(() => identityAccounts.id),
  permission: text('permission').notNull(),
  resourceType: text('resource_type').notNull(),
  resourceId: text('resource_id'),
  expiresAt: timestamp('expires_at', { withTimezone: true }),
  revokedAt: timestamp('revoked_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const auditEvents = mmcSchema.table('audit_events', {
  id: text('id').primaryKey(),
  actorAccountId: text('actor_account_id').references(() => identityAccounts.id),
  action: text('action').notNull(),
  subjectType: text('subject_type').notNull(),
  subjectId: text('subject_id'),
  outcome: text('outcome').notNull(),
  correlationId: text('correlation_id'),
  metadata: jsonb('metadata').$type<Record<string, unknown> | null>(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const accountStatus = ['ACTIVE', 'SUSPENDED', 'CLOSED'] as const;
export const accountKind = ['CLIENT', 'STAFF'] as const;
export const roles = ['CLIENT', 'SUPER_ADMIN', 'ADMIN', 'SUPPORT', 'SALES', 'TECHNICIAN', 'DRIVER'] as const;
export type AccountStatus = typeof accountStatus[number];
export type AccountKind = typeof accountKind[number];
export type Role = typeof roles[number];
