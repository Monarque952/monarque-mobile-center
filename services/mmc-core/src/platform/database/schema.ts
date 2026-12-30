import { boolean, check, index, integer, jsonb, numeric, pgSchema, primaryKey, text, timestamp, uniqueIndex } from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';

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
  city: text('city'),
  address: text('address'),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
}, (table) => ({
  emailUnique: uniqueIndex('identity_accounts_email_unique').on(table.email),
}));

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

export const accountNotificationPreferences = mmcSchema.table('account_notification_preferences', {
  accountId: text('account_id').primaryKey().references(() => identityAccounts.id),
  inAppEnabled: boolean('in_app_enabled').notNull().default(true),
  emailEnabled: boolean('email_enabled').notNull().default(true),
  whatsappEnabled: boolean('whatsapp_enabled').notNull().default(false),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});

export const identityCredentials = mmcSchema.table('identity_credentials', {
  accountId: text('account_id').primaryKey().references(() => identityAccounts.id),
  passwordHash: text('password_hash').notNull(),
  emailVerifiedAt: timestamp('email_verified_at', { withTimezone: true }),
  failedLoginCount: integer('failed_login_count').notNull().default(0),
  lockedUntil: timestamp('locked_until', { withTimezone: true }),
  passwordChangedAt: timestamp('password_changed_at', { withTimezone: true }).defaultNow().notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});

export const authActionPurposes = ['EMAIL_VERIFICATION', 'PASSWORD_RESET'] as const;
export type AuthActionPurpose = typeof authActionPurposes[number];

export const authActionTokens = mmcSchema.table('auth_action_tokens', {
  id: text('id').primaryKey(),
  accountId: text('account_id').notNull().references(() => identityAccounts.id),
  purpose: text('purpose').notNull(),
  tokenHash: text('token_hash').notNull(),
  expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
  consumedAt: timestamp('consumed_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
}, (table) => ({
  tokenUnique: uniqueIndex('auth_action_tokens_token_hash_unique').on(table.tokenHash),
  accountPurposeIndex: index('auth_action_tokens_account_purpose_idx').on(table.accountId, table.purpose),
}));

export const rateLimitBuckets = mmcSchema.table('rate_limit_buckets', {
  bucketKey: text('bucket_key').primaryKey(),
  windowStartedAt: timestamp('window_started_at', { withTimezone: true }).notNull(),
  hits: integer('hits').notNull().default(0),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});

export const authSessions = mmcSchema.table('auth_sessions', {
  id: text('id').primaryKey(),
  accountId: text('account_id').notNull().references(() => identityAccounts.id),
  tokenHash: text('token_hash').notNull(),
  expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
  lastSeenAt: timestamp('last_seen_at', { withTimezone: true }).defaultNow().notNull(),
  revokedAt: timestamp('revoked_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
}, (table) => ({
  tokenUnique: uniqueIndex('auth_sessions_token_hash_unique').on(table.tokenHash),
  accountIndex: index('auth_sessions_account_id_idx').on(table.accountId),
}));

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
  storage: text('storage'),
  color: text('color'),
  purchaseYear: integer('purchase_year'),
  description: text('description'),
  archivedAt: timestamp('archived_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});

export const serviceCatalog = mmcSchema.table('service_catalog', {
  id: text('id').primaryKey(),
  code: text('code').notNull(),
  category: text('category').notNull(),
  name: text('name').notNull(),
  description: text('description').notNull(),
  defaultCaseType: text('default_case_type'),
  requiresDevice: boolean('requires_device').notNull().default(false),
  active: boolean('active').notNull().default(true),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
}, (table) => ({
  codeUnique: uniqueIndex('service_catalog_code_unique').on(table.code),
}));

export const serviceZones = mmcSchema.table('service_zones', {
  id: text('id').primaryKey(),
  code: text('code').notNull(),
  city: text('city').notNull(),
  name: text('name').notNull(),
  centerLatitude: numeric('center_latitude', { precision: 10, scale: 7 }).notNull(),
  centerLongitude: numeric('center_longitude', { precision: 10, scale: 7 }).notNull(),
  radiusMeters: integer('radius_meters').notNull(),
  active: boolean('active').notNull().default(true),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
}, (table) => ({
  codeUnique: uniqueIndex('service_zones_code_unique').on(table.code),
}));

export const serviceLocations = mmcSchema.table('service_locations', {
  id: text('id').primaryKey(),
  customerAccountId: text('customer_account_id').notNull().references(() => identityAccounts.id),
  zoneId: text('zone_id').references(() => serviceZones.id),
  label: text('label').notNull(),
  addressLine: text('address_line').notNull(),
  city: text('city').notNull(),
  landmark: text('landmark'),
  latitude: numeric('latitude', { precision: 10, scale: 7 }).notNull(),
  longitude: numeric('longitude', { precision: 10, scale: 7 }).notNull(),
  accuracyMeters: numeric('accuracy_meters', { precision: 10, scale: 2 }).notNull(),
  source: text('source').notNull(),
  capturedAt: timestamp('captured_at', { withTimezone: true }).notNull(),
  consentVersion: text('consent_version').notNull(),
  consentedAt: timestamp('consented_at', { withTimezone: true }).notNull(),
  coverageStatus: text('coverage_status').notNull(),
  archivedAt: timestamp('archived_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
}, (table) => ({
  customerActiveIndex: index('service_locations_customer_active_idx').on(table.customerAccountId, table.archivedAt),
}));

export const serviceRequests = mmcSchema.table('service_requests', {
  id: text('id').primaryKey(),
  customerAccountId: text('customer_account_id').notNull().references(() => identityAccounts.id),
  serviceId: text('service_id').notNull().references(() => serviceCatalog.id),
  deviceId: text('device_id').references(() => customerDevices.id),
  serviceLocationId: text('service_location_id').references(() => serviceLocations.id),
  channel: text('channel').notNull(),
  title: text('title').notNull(),
  problemDescription: text('problem_description').notNull(),
  priority: text('priority').notNull(),
  source: text('source').notNull(),
  campaignCode: text('campaign_code'),
  referralCode: text('referral_code'),
  state: text('state').notNull(),
  revision: integer('revision').notNull().default(1),
  rejectionReason: text('rejection_reason'),
  serviceCaseId: text('service_case_id'),
  appointmentId: text('appointment_id'),
  fieldAssignmentId: text('field_assignment_id'),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  closedAt: timestamp('closed_at', { withTimezone: true }),
}, (table) => ({
  serviceCaseUnique: uniqueIndex('service_requests_service_case_unique').on(table.serviceCaseId),
  customerStateIndex: index('service_requests_customer_state_idx').on(table.customerAccountId, table.state),
}));

export const callbackRequests = mmcSchema.table('callback_requests', {
  id: text('id').primaryKey(),
  customerAccountId: text('customer_account_id').notNull().references(() => identityAccounts.id),
  serviceRequestId: text('service_request_id').references(() => serviceRequests.id),
  reason: text('reason').notNull(),
  preferredChannel: text('preferred_channel').notNull(),
  status: text('status').notNull(),
  handledBy: text('handled_by').references(() => identityAccounts.id),
  handledAt: timestamp('handled_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
}, (table) => ({
  customerStatusIndex: index('callback_requests_customer_status_idx').on(table.customerAccountId, table.status),
}));

export const serviceFeedback = mmcSchema.table('service_feedback', {
  id: text('id').primaryKey(),
  customerAccountId: text('customer_account_id').notNull().references(() => identityAccounts.id),
  serviceCaseId: text('service_case_id').notNull().references(() => serviceCases.id),
  rating: integer('rating').notNull(),
  comment: text('comment'),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
}, (table) => ({
  caseUnique: uniqueIndex('service_feedback_case_unique').on(table.serviceCaseId),
  customerIndex: index('service_feedback_customer_idx').on(table.customerAccountId, table.createdAt),
}));

export const serviceCases = mmcSchema.table('service_cases', {
  id: text('id').primaryKey(),
  customerAccountId: text('customer_account_id').notNull().references(() => identityAccounts.id),
  deviceId: text('device_id').notNull().references(() => customerDevices.id),
  caseType: text('case_type').notNull(),
  state: text('state').notNull(),
  revision: integer('revision').notNull().default(1),
  title: text('title').notNull(),
  problemDescription: text('problem_description').notNull(),
  ownershipProofStatus: text('ownership_proof_status').notNull(),
  assignedTechnicianId: text('assigned_technician_id').references(() => identityAccounts.id),
  serviceRequestId: text('service_request_id').references(() => serviceRequests.id),
  serviceChannel: text('service_channel'),
  serviceLocationId: text('service_location_id').references(() => serviceLocations.id),
  appointmentId: text('appointment_id'),
  fieldAssignmentId: text('field_assignment_id'),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  closedAt: timestamp('closed_at', { withTimezone: true }),
});

export const appointments = mmcSchema.table('appointments', {
  id: text('id').primaryKey(),
  serviceRequestId: text('service_request_id').notNull().references(() => serviceRequests.id),
  startsAt: timestamp('starts_at', { withTimezone: true }).notNull(),
  endsAt: timestamp('ends_at', { withTimezone: true }).notNull(),
  state: text('state').notNull(),
  reason: text('reason'),
  requestedBy: text('requested_by').notNull().references(() => identityAccounts.id),
  confirmedBy: text('confirmed_by').references(() => identityAccounts.id),
  revision: integer('revision').notNull().default(1),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  cancelledAt: timestamp('cancelled_at', { withTimezone: true }),
}, (table) => ({
  requestIndex: index('appointments_request_idx').on(table.serviceRequestId, table.state),
}));

export const technicianAvailability = mmcSchema.table('technician_availability', {
  id: text('id').primaryKey(),
  technicianAccountId: text('technician_account_id').notNull().references(() => identityAccounts.id),
  startsAt: timestamp('starts_at', { withTimezone: true }).notNull(),
  endsAt: timestamp('ends_at', { withTimezone: true }).notNull(),
  state: text('state').notNull(),
  createdBy: text('created_by').notNull().references(() => identityAccounts.id),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
}, (table) => ({
  technicianWindowIndex: index('technician_availability_window_idx').on(table.technicianAccountId, table.startsAt, table.endsAt),
}));

export const fieldAssignments = mmcSchema.table('field_assignments', {
  id: text('id').primaryKey(),
  serviceRequestId: text('service_request_id').notNull().references(() => serviceRequests.id),
  appointmentId: text('appointment_id').notNull().references(() => appointments.id),
  technicianAccountId: text('technician_account_id').notNull().references(() => identityAccounts.id),
  state: text('state').notNull(),
  assignedBy: text('assigned_by').notNull().references(() => identityAccounts.id),
  assignedAt: timestamp('assigned_at', { withTimezone: true }).defaultNow().notNull(),
  startedAt: timestamp('started_at', { withTimezone: true }),
  arrivedAt: timestamp('arrived_at', { withTimezone: true }),
  completedAt: timestamp('completed_at', { withTimezone: true }),
  completionReport: text('completion_report'),
  revision: integer('revision').notNull().default(1),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
}, (table) => ({
  activeRequestUnique: uniqueIndex('field_assignments_active_request_unique').on(table.serviceRequestId),
  technicianStateIndex: index('field_assignments_technician_state_idx').on(table.technicianAccountId, table.state),
}));

export const fieldVisitEvents = mmcSchema.table('field_visit_events', {
  id: text('id').primaryKey(),
  assignmentId: text('assignment_id').notNull().references(() => fieldAssignments.id),
  eventType: text('event_type').notNull(),
  actorAccountId: text('actor_account_id').notNull().references(() => identityAccounts.id),
  occurredAt: timestamp('occurred_at', { withTimezone: true }).notNull(),
  report: text('report'),
  evidenceRef: text('evidence_ref'),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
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
  serviceRequestId: text('service_request_id').references(() => serviceRequests.id),
  serviceId: text('service_id').references(() => serviceCatalog.id),
  revision: integer('revision').notNull(),
  currency: text('currency').notNull(),
  travelFeeMinor: numeric('travel_fee_minor', { precision: 20, scale: 0 }).notNull().default('0'),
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
  fileName: text('file_name').notNull().default('attachment'),
  mimeType: text('mime_type').notNull(),
  byteSize: integer('byte_size').notNull(),
  sha256: text('sha256').notNull(),
  scanStatus: text('scan_status').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  scannedAt: timestamp('scanned_at', { withTimezone: true }),
});

export const conversationReads = mmcSchema.table('conversation_reads', {
  conversationId: text('conversation_id').notNull().references(() => conversations.id),
  accountId: text('account_id').notNull().references(() => identityAccounts.id),
  lastReadAt: timestamp('last_read_at', { withTimezone: true }).notNull(),
}, (table) => ({
  readKey: primaryKey({ columns: [table.conversationId, table.accountId] }),
  accountIndex: index('conversation_reads_account_idx').on(table.accountId),
}));

export const conversationNotes = mmcSchema.table('conversation_notes', {
  id: text('id').primaryKey(),
  conversationId: text('conversation_id').notNull().references(() => conversations.id),
  authorAccountId: text('author_account_id').notNull().references(() => identityAccounts.id),
  body: text('body').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
}, (table) => ({
  conversationCreatedIndex: index('conversation_notes_conversation_created_idx').on(table.conversationId, table.createdAt),
}));

export const outboxEvents = mmcSchema.table('outbox_events', {
  id: text('id').primaryKey(),
  eventType: text('event_type').notNull(),
  aggregateType: text('aggregate_type').notNull(),
  aggregateId: text('aggregate_id').notNull(),
  aggregateVersion: integer('aggregate_version').notNull(),
  payload: jsonb('payload').$type<Record<string, unknown>>().notNull(),
  status: text('status').notNull(),
  attempts: integer('attempts').notNull().default(0),
  availableAt: timestamp('available_at', { withTimezone: true }).defaultNow().notNull(),
  lockedAt: timestamp('locked_at', { withTimezone: true }),
  lastError: text('last_error'),
  correlationId: text('correlation_id'),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  deliveredAt: timestamp('delivered_at', { withTimezone: true }),
}, (table) => ({
  aggregateVersionUnique: uniqueIndex('outbox_events_aggregate_version_unique').on(table.aggregateType, table.aggregateId, table.aggregateVersion),
}));

export const notifications = mmcSchema.table('notifications', {
  id: text('id').primaryKey(),
  accountId: text('account_id').notNull().references(() => identityAccounts.id),
  sourceEventId: text('source_event_id').notNull().references(() => outboxEvents.id),
  templateKey: text('template_key').notNull(),
  objectReference: text('object_reference').notNull(),
  channel: text('channel').notNull(),
  status: text('status').notNull(),
  payload: jsonb('payload').$type<Record<string, unknown>>().notNull(),
  readAt: timestamp('read_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
}, (table) => ({
  deliveryUnique: uniqueIndex('notifications_event_account_channel_unique').on(table.sourceEventId, table.accountId, table.channel),
}));

export const warrantyCases = mmcSchema.table('warranty_cases', {
  id: text('id').primaryKey(),
  clientAccountId: text('client_account_id').notNull().references(() => identityAccounts.id),
  serviceCaseId: text('service_case_id').references(() => serviceCases.id),
  externalOrderId: text('external_order_id'),
  title: text('title').notNull(),
  description: text('description').notNull(),
  status: text('status').notNull(),
  revision: integer('revision').notNull().default(1),
  eligibilityStatus: text('eligibility_status').notNull(),
  assignedAgentId: text('assigned_agent_id').references(() => identityAccounts.id),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  closedAt: timestamp('closed_at', { withTimezone: true }),
}, (table) => ({
  oneOrigin: check('warranty_cases_one_origin', sql`(${table.serviceCaseId} IS NOT NULL) <> (${table.externalOrderId} IS NOT NULL)`),
}));

export const warrantyStateEvents = mmcSchema.table('warranty_state_events', {
  id: text('id').primaryKey(),
  warrantyCaseId: text('warranty_case_id').notNull().references(() => warrantyCases.id),
  fromState: text('from_state'),
  toState: text('to_state').notNull(),
  actorAccountId: text('actor_account_id').notNull().references(() => identityAccounts.id),
  reason: text('reason'),
  evidenceRef: text('evidence_ref'),
  correlationId: text('correlation_id'),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const notificationDeliveries = mmcSchema.table('notification_deliveries', {
  id: text('id').primaryKey(),
  sourceEventId: text('source_event_id').notNull().references(() => outboxEvents.id),
  accountId: text('account_id').notNull().references(() => identityAccounts.id),
  channel: text('channel').notNull(),
  status: text('status').notNull(),
  providerMessageId: text('provider_message_id'),
  attempts: integer('attempts').notNull().default(0),
  lastError: text('last_error'),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  deliveredAt: timestamp('delivered_at', { withTimezone: true }),
}, (table) => ({
  deliveryUnique: uniqueIndex('notification_deliveries_event_account_channel_unique').on(table.sourceEventId, table.accountId, table.channel),
}));

export const warrantyResolutions = mmcSchema.table('warranty_resolutions', {
  id: text('id').primaryKey(),
  warrantyCaseId: text('warranty_case_id').notNull().references(() => warrantyCases.id),
  revision: integer('revision').notNull(),
  resolutionType: text('resolution_type').notNull(),
  description: text('description').notNull(),
  status: text('status').notNull(),
  createdBy: text('created_by').notNull().references(() => identityAccounts.id),
  decidedBy: text('decided_by').references(() => identityAccounts.id),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  decidedAt: timestamp('decided_at', { withTimezone: true }),
}, (table) => ({
  caseRevisionUnique: uniqueIndex('warranty_resolutions_case_revision_unique').on(table.warrantyCaseId, table.revision),
}));

export const serviceCaseTypes = ['REPAIR', 'MAINTENANCE', 'UNLOCK'] as const;
export const serviceCatalogCategories = ['SMARTPHONE', 'COMPUTER', 'SURVEILLANCE', 'SOFTWARE', 'OTHER'] as const;
export const serviceChannels = ['HOME', 'STORE', 'DROP_OFF'] as const;
export const serviceLocationSources = ['DEVICE_GPS', 'MAP_PIN', 'MANUAL'] as const;
export const serviceLocationCoverageStatuses = ['COVERED', 'OUT_OF_ZONE', 'NEEDS_CONFIRMATION'] as const;
export const serviceZoneStates = ['ACTIVE', 'INACTIVE'] as const;
export const appointmentStates = ['REQUESTED', 'PROPOSED', 'CONFIRMED', 'RESCHEDULED', 'CANCELLED', 'COMPLETED', 'NO_SHOW'] as const;
export const availabilityStates = ['AVAILABLE', 'UNAVAILABLE'] as const;
export const fieldAssignmentStates = ['ASSIGNED', 'EN_ROUTE', 'ARRIVED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED'] as const;
export const fieldVisitEventTypes = ['EN_ROUTE', 'ARRIVED', 'STARTED', 'COMPLETED', 'CANCELLED'] as const;
export const serviceRequestPriorities = ['NORMAL', 'URGENT'] as const;
export const serviceRequestSources = ['DIRECT', 'REFERRAL', 'CAMPAIGN', 'STAFF'] as const;
export const callbackRequestChannels = ['PHONE', 'EMAIL'] as const;
export const callbackRequestStatuses = ['OPEN', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED'] as const;
export const serviceRequestStates = ['DRAFT', 'SUBMITTED', 'QUALIFYING', 'NEEDS_INFORMATION', 'QUOTED', 'ACCEPTED', 'SCHEDULED', 'IN_PROGRESS', 'COMPLETED', 'CLOSED', 'DECLINED', 'CANCELLED', 'OUT_OF_ZONE', 'NO_SLOT', 'BLOCKED', 'REWORK'] as const;
export const serviceCaseStates = [
  'REQUESTED', 'AWAITING_RECEPTION', 'RECEIVED', 'DIAGNOSIS', 'QUOTED', 'APPROVED', 'DECLINED',
  'IN_PROGRESS', 'PAUSED', 'BLOCKED', 'QUALITY_CHECK', 'REWORK', 'READY_FOR_RETURN', 'RETURNED', 'CLOSED',
] as const;
export const ownershipProofStatuses = ['NOT_REQUIRED', 'PENDING', 'VERIFIED', 'REJECTED'] as const;
export const deviceCategories = ['SMARTPHONE', 'TABLET', 'COMPUTER', 'CONSOLE', 'CAMERA', 'OTHER'] as const;
export const currencies = ['USD', 'CDF'] as const;
export const quoteStatuses = ['ISSUED', 'ACCEPTED', 'DECLINED', 'EXPIRED', 'SUPERSEDED'] as const;
export const conversationStatuses = ['OPEN', 'WAITING_CUSTOMER', 'WAITING_MMC', 'RESOLVED', 'ARCHIVED'] as const;
export const messageKinds = ['TEXT', 'IMAGE', 'DOCUMENT', 'VOICE'] as const;
export const attachmentScanStatuses = ['QUARANTINED', 'SAFE', 'REJECTED'] as const;
export const outboxStatuses = ['PENDING', 'PROCESSING', 'DELIVERED', 'DEAD'] as const;
export const notificationStatuses = ['UNREAD', 'READ'] as const;
export const notificationChannels = ['IN_APP', 'EMAIL', 'WHATSAPP'] as const;
export const notificationDeliveryStatuses = ['PENDING', 'PROCESSING', 'DELIVERED', 'FAILED'] as const;
export const warrantyCaseStates = ['OPENED', 'TRIAGE', 'EVIDENCE_REQUIRED', 'IN_REVIEW', 'RESOLUTION_OFFERED', 'APPROVED', 'EXECUTING', 'RESOLVED', 'CLOSED', 'CONTESTED'] as const;
export const warrantyEligibilityStatuses = ['UNASSESSED', 'REQUIRES_REVIEW', 'ELIGIBLE', 'NOT_ELIGIBLE'] as const;
export const warrantyResolutionTypes = ['REPAIR', 'REPLACEMENT', 'RETURN', 'COMMERCIAL_ADJUSTMENT_REVIEW', 'REFUND_REVIEW'] as const;
export const warrantyResolutionStatuses = ['OFFERED', 'ACCEPTED', 'DECLINED', 'SUPERSEDED'] as const;

export const accountStatus = ['ACTIVE', 'SUSPENDED', 'CLOSED'] as const;
export const accountKind = ['CLIENT', 'STAFF'] as const;
export const roles = ['CLIENT', 'SUPER_ADMIN', 'ADMIN', 'SUPPORT', 'SALES', 'TECHNICIAN', 'FIELD_COORDINATOR', 'DRIVER'] as const;
export type AccountStatus = typeof accountStatus[number];
export type AccountKind = typeof accountKind[number];
export type Role = typeof roles[number];
export type ServiceCaseType = typeof serviceCaseTypes[number];
export type ServiceCatalogCategory = typeof serviceCatalogCategories[number];
export type ServiceChannel = typeof serviceChannels[number];
export type ServiceLocationSource = typeof serviceLocationSources[number];
export type ServiceLocationCoverageStatus = typeof serviceLocationCoverageStatuses[number];
export type AppointmentState = typeof appointmentStates[number];
export type AvailabilityState = typeof availabilityStates[number];
export type FieldAssignmentState = typeof fieldAssignmentStates[number];
export type FieldVisitEventType = typeof fieldVisitEventTypes[number];
export type ServiceRequestPriority = typeof serviceRequestPriorities[number];
export type ServiceRequestSource = typeof serviceRequestSources[number];
export type ServiceRequestState = typeof serviceRequestStates[number];
export type ServiceCaseState = typeof serviceCaseStates[number];
export type OwnershipProofStatus = typeof ownershipProofStatuses[number];
export type DeviceCategory = typeof deviceCategories[number];
export type Currency = typeof currencies[number];
export type QuoteStatus = typeof quoteStatuses[number];
export type ConversationStatus = typeof conversationStatuses[number];
export type MessageKind = typeof messageKinds[number];
export type AttachmentScanStatus = typeof attachmentScanStatuses[number];
export type OutboxStatus = typeof outboxStatuses[number];
export type NotificationStatus = typeof notificationStatuses[number];
export type NotificationChannel = typeof notificationChannels[number];
export type NotificationDeliveryStatus = typeof notificationDeliveryStatuses[number];
export type WarrantyCaseState = typeof warrantyCaseStates[number];
export type WarrantyEligibilityStatus = typeof warrantyEligibilityStatuses[number];
export type WarrantyResolutionType = typeof warrantyResolutionTypes[number];
export type WarrantyResolutionStatus = typeof warrantyResolutionStatuses[number];
