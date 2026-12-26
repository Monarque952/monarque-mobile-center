import { integer, jsonb, numeric, pgSchema, primaryKey, text, timestamp, uniqueIndex } from 'drizzle-orm/pg-core';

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

export const customerDevices = mmcSchema.table('customer_devices', {
  id: text('id').primaryKey(),
  ownerAccountId: text('owner_account_id').notNull().references(() => identityAccounts.id),
  category: text('category').notNull(),
  brand: text('brand'),
  model: text('model'),
  serialNumber: text('serial_number'),
  imei: text('imei'),
  description: text('description'),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});

export const serviceCases = mmcSchema.table('service_cases', {
  id: text('id').primaryKey(),
  customerAccountId: text('customer_account_id').notNull().references(() => identityAccounts.id),
  deviceId: text('device_id').notNull().references(() => customerDevices.id),
  caseType: text('case_type').notNull(),
  state: text('state').notNull(),
  title: text('title').notNull(),
  problemDescription: text('problem_description').notNull(),
  ownershipProofStatus: text('ownership_proof_status').notNull(),
  assignedTechnicianId: text('assigned_technician_id').references(() => identityAccounts.id),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  closedAt: timestamp('closed_at', { withTimezone: true }),
});

export const serviceStateEvents = mmcSchema.table('service_state_events', {
  id: text('id').primaryKey(),
  caseId: text('case_id').notNull().references(() => serviceCases.id),
  fromState: text('from_state'),
  toState: text('to_state').notNull(),
  actorAccountId: text('actor_account_id').notNull().references(() => identityAccounts.id),
  reason: text('reason'),
  evidenceRef: text('evidence_ref'),
  correlationId: text('correlation_id'),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const diagnostics = mmcSchema.table('diagnostics', {
  id: text('id').primaryKey(),
  serviceCaseId: text('service_case_id').notNull().references(() => serviceCases.id),
  revision: integer('revision').notNull(),
  summary: text('summary').notNull(),
  findings: text('findings').notNull(),
  recommendedAction: text('recommended_action').notNull(),
  preparedBy: text('prepared_by').notNull().references(() => identityAccounts.id),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
}, (table) => ({
  caseRevisionUnique: uniqueIndex('diagnostics_case_revision_unique').on(table.serviceCaseId, table.revision),
}));

export const serviceQuotes = mmcSchema.table('service_quotes', {
  id: text('id').primaryKey(),
  serviceCaseId: text('service_case_id').notNull().references(() => serviceCases.id),
  revision: integer('revision').notNull(),
  currency: text('currency').notNull(),
  totalMinor: numeric('total_minor', { precision: 20, scale: 0 }).notNull(),
  lineItems: jsonb('line_items').$type<Array<{ label: string; amountMinor: string }>>().notNull(),
  terms: text('terms').notNull(),
  status: text('status').notNull(),
  expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
  issuedAt: timestamp('issued_at', { withTimezone: true }).defaultNow().notNull(),
  acceptedAt: timestamp('accepted_at', { withTimezone: true }),
  decidedBy: text('decided_by').references(() => identityAccounts.id),
  createdBy: text('created_by').notNull().references(() => identityAccounts.id),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
}, (table) => ({
  caseRevisionUnique: uniqueIndex('service_quotes_case_revision_unique').on(table.serviceCaseId, table.revision),
}));

export const conversations = mmcSchema.table('conversations', {
  id: text('id').primaryKey(),
  clientAccountId: text('client_account_id').notNull().references(() => identityAccounts.id),
  assignedAgentId: text('assigned_agent_id').references(() => identityAccounts.id),
  status: text('status').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
}, (table) => ({
  clientUnique: uniqueIndex('conversations_client_unique').on(table.clientAccountId),
}));

export const messages = mmcSchema.table('messages', {
  id: text('id').primaryKey(),
  conversationId: text('conversation_id').notNull().references(() => conversations.id),
  authorAccountId: text('author_account_id').notNull().references(() => identityAccounts.id),
  kind: text('kind').notNull(),
  body: text('body'),
  clientMessageId: text('client_message_id').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
}, (table) => ({
  idempotencyUnique: uniqueIndex('messages_conversation_client_id_unique').on(table.conversationId, table.clientMessageId),
}));

export const attachments = mmcSchema.table('attachments', {
  id: text('id').primaryKey(),
  conversationId: text('conversation_id').notNull().references(() => conversations.id),
  messageId: text('message_id').references(() => messages.id),
  objectKey: text('object_key').notNull().unique(),
  mimeType: text('mime_type').notNull(),
  byteSize: integer('byte_size').notNull(),
  sha256: text('sha256').notNull(),
  scanStatus: text('scan_status').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  scannedAt: timestamp('scanned_at', { withTimezone: true }),
});

export const serviceCaseTypes = ['REPAIR', 'MAINTENANCE', 'UNLOCK'] as const;
export const serviceCaseStates = [
  'REQUESTED', 'AWAITING_RECEPTION', 'RECEIVED', 'DIAGNOSIS', 'QUOTED', 'APPROVED', 'DECLINED',
  'IN_PROGRESS', 'PAUSED', 'BLOCKED', 'QUALITY_CHECK', 'REWORK', 'READY_FOR_RETURN', 'RETURNED', 'CLOSED',
] as const;
export const ownershipProofStatuses = ['NOT_REQUIRED', 'PENDING', 'VERIFIED', 'REJECTED'] as const;
export const deviceCategories = ['SMARTPHONE', 'TABLET', 'COMPUTER', 'CONSOLE', 'CAMERA', 'OTHER'] as const;
export const currencies = ['USD', 'CDF'] as const;
export const quoteStatuses = ['ISSUED', 'ACCEPTED', 'DECLINED', 'EXPIRED', 'SUPERSEDED'] as const;
export const conversationStatuses = ['OPEN', 'ARCHIVED'] as const;
export const messageKinds = ['TEXT', 'IMAGE', 'DOCUMENT', 'VOICE'] as const;
export const attachmentScanStatuses = ['QUARANTINED', 'SAFE', 'REJECTED'] as const;

export const accountStatus = ['ACTIVE', 'SUSPENDED', 'CLOSED'] as const;
export const accountKind = ['CLIENT', 'STAFF'] as const;
export const roles = ['CLIENT', 'SUPER_ADMIN', 'ADMIN', 'SUPPORT', 'SALES', 'TECHNICIAN', 'DRIVER'] as const;
export type AccountStatus = typeof accountStatus[number];
export type AccountKind = typeof accountKind[number];
export type Role = typeof roles[number];
export type ServiceCaseType = typeof serviceCaseTypes[number];
export type ServiceCaseState = typeof serviceCaseStates[number];
export type OwnershipProofStatus = typeof ownershipProofStatuses[number];
export type DeviceCategory = typeof deviceCategories[number];
export type Currency = typeof currencies[number];
export type QuoteStatus = typeof quoteStatuses[number];
export type ConversationStatus = typeof conversationStatuses[number];
export type MessageKind = typeof messageKinds[number];
export type AttachmentScanStatus = typeof attachmentScanStatuses[number];
