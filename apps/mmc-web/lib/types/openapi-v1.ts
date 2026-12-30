/**
 * Interfaces et adaptateurs compatibles avec le contrat OpenAPI REST /v1
 * de MonarQue Mobile Center.
 *
 * NOTE D'INTEGRATION :
 * Ce fichier sert de couche de typage transitoire avant la génération
 * automatique via `openapi-typescript`. Aucune logique métier (prix, droits,
 * transitions autorisées) n'est recalculée côté client.
 */

export type UserRole = 'client' | 'technician' | 'support' | 'admin';

export type AccountStatus = 'active' | 'suspended' | 'closed';

export type PermissionKey =
  | 'profile:read:any'
  | 'dossiers:read'
  | 'dossiers:create'
  | 'dossiers:transition'
  | 'dossiers:assign'
  | 'devices:manage'
  | 'diagnostics:read'
  | 'diagnostics:write'
  | 'quotes:read'
  | 'quotes:decide'
  | 'quotes:write'
  | 'messages:client_read'
  | 'messages:client_send'
  | 'messages:support_read'
  | 'messages:support_send'
  | 'attachments:scan_read'
  | 'warranties:manage'
  | 'clients:directory_read'
  | 'outbox:read';

export type ApiErrorCode =
  | 'UNAUTHORIZED'
  | 'FORBIDDEN'
  | 'NOT_FOUND'
  | 'REVISION_CONFLICT'
  | 'VALIDATION_ERROR'
  | 'ACCOUNT_SUSPENDED'
  | 'ACCOUNT_CLOSED'
  | 'SERVER_ERROR'
  | 'NETWORK_TIMEOUT';

export interface FieldValidationError {
  field: string;
  message: string;
}

export interface ApiErrorPayload {
  status: number;
  code: ApiErrorCode;
  message: string;
  details?: string;
  fieldErrors?: FieldValidationError[];
  currentRevision?: number;
  requestId?: string;
  retryable?: boolean;
}

export class ApiClientError extends Error {
  public readonly status: number;
  public readonly code: ApiErrorCode;
  public readonly details?: string;
  public readonly fieldErrors?: FieldValidationError[];
  public readonly currentRevision?: number;
  public readonly requestId?: string;
  public readonly retryable: boolean;

  constructor(payload: ApiErrorPayload) {
    super(payload.message);
    this.name = 'ApiClientError';
    this.status = payload.status;
    this.code = payload.code;
    this.details = payload.details;
    this.fieldErrors = payload.fieldErrors;
    this.currentRevision = payload.currentRevision;
    this.requestId = payload.requestId;
    this.retryable = Boolean(payload.retryable);
  }
}

export type DemoScenario =
  | 'nominal'
  | 'loading'
  | 'slow_retry'
  | 'empty'
  | '401'
  | '403'
  | '404'
  | '409'
  | '422'
  | '500'
  | 'suspended'
  | 'closed';

export interface SessionUser {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  city: string;
  address?: string;
  role: UserRole;
  accountStatus: AccountStatus;
  preferredLanguage: 'fr';
  createdAt: string;
  /** Renvoyées exclusivement par l'API /v1/me */
  permissions?: PermissionKey[];
  /** Présent uniquement pour les comptes internes autorisés */
  department?: string;
  sessionExpiresAt?: string;
}

export interface NotificationPreferences {
  accountId: string;
  inAppEnabled: boolean;
  emailEnabled: boolean;
  whatsappEnabled: boolean;
  updatedAt: string;
}

export interface ActiveSession {
  id: string;
  createdAt: string;
  lastSeenAt: string;
  expiresAt: string;
  revokedAt?: string | null;
}

export interface ClientSummary {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  city: string;
  accountStatus: AccountStatus;
  deviceCount: number;
  activeDossierCount: number;
  totalSpentUsd: number;
  createdAt: string;
}

export interface StaffAccountRecord {
  id: string;
  kind: 'CLIENT' | 'STAFF';
  displayName: string;
  email?: string | null;
  phone?: string | null;
  status: 'ACTIVE' | 'SUSPENDED' | 'CLOSED';
  roles: string[];
}

export interface DeviceRecord {
  id: string;
  ownerId: string;
  brand: string;
  model: string;
  storage: string;
  color: string;
  serialOrImei: string;
  purchaseYear: number;
  notes?: string;
  archived: boolean;
  archivedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface DevicePayload {
  brand: string;
  model: string;
  storage: string;
  color: string;
  serialOrImei: string;
  purchaseYear: number;
  notes?: string;
}

export interface ServiceCatalogItem {
  id: string;
  code: string;
  category: string;
  name: string;
  description: string;
  defaultCaseType?: string | null;
  requiresDevice: boolean;
  active: boolean;
}

export type ServiceRequestChannel = 'HOME' | 'BOUTIQUE' | 'DROP_OFF';

export interface ServiceRequestRecord {
  id: string;
  customerAccountId: string;
  serviceId: string;
  deviceId?: string | null;
  channel: ServiceRequestChannel;
  title: string;
  problemDescription: string;
  priority: string;
  source: string;
  campaignCode?: string | null;
  referralCode?: string | null;
  state: string;
  revision: number;
  serviceLocationId?: string | null;
  appointmentId?: string | null;
  service?: { id: string; code: string; name: string; active: boolean } | null;
  clientStatus: { code: string; label: string; nextAction: string };
  createdAt: string;
  updatedAt: string;
}

export type ServiceLocationSource = 'DEVICE_GPS' | 'MAP_PIN' | 'MANUAL';
export type ServiceLocationCoverage = 'COVERED' | 'NEEDS_CONFIRMATION' | 'OUT_OF_ZONE';

export interface ServiceLocationRecord {
  id: string;
  customerAccountId: string;
  zoneId?: string | null;
  label: string;
  addressLine: string;
  city: string;
  landmark?: string | null;
  latitude: number;
  longitude: number;
  accuracyMeters: number;
  source: ServiceLocationSource;
  capturedAt: string;
  consentVersion: string;
  coverageStatus: ServiceLocationCoverage;
}

export interface CreateServiceLocationPayload {
  label: string;
  addressLine: string;
  city: string;
  landmark?: string;
  latitude: number;
  longitude: number;
  accuracyMeters: number;
  source: ServiceLocationSource;
  capturedAt: string;
  consentVersion: string;
  locationConfirmed: boolean;
}

export interface AppointmentRecord {
  id: string;
  serviceRequestId: string;
  startsAt: string;
  endsAt: string;
  state: 'REQUESTED' | 'PROPOSED' | 'CONFIRMED' | 'RESCHEDULED' | 'CANCELLED' | 'COMPLETED' | 'NO_SHOW';
  requestedBy: string;
  confirmedBy?: string | null;
  reason?: string | null;
  revision: number;
  createdAt: string;
  updatedAt: string;
}

export interface ServiceProgressRecord {
  serviceRequestId: string;
  requestState: string;
  appointment: AppointmentRecord | null;
  assignment: {
    id: string;
    state: 'ASSIGNED' | 'EN_ROUTE' | 'ARRIVED' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED';
    assignedAt: string;
    startedAt?: string | null;
    arrivedAt?: string | null;
    completedAt?: string | null;
    completionReport?: string | null;
  } | null;
}

export interface AppointmentWindow {
  startsAt: string;
  endsAt: string;
}

export type CallbackRequestChannel = 'PHONE' | 'EMAIL';
export type CallbackRequestStatus = 'OPEN' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED';

export interface CallbackRequestRecord {
  id: string;
  customerAccountId: string;
  serviceRequestId?: string | null;
  reason: string;
  preferredChannel: CallbackRequestChannel;
  status: CallbackRequestStatus;
  handledBy?: string | null;
  handledAt?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ServiceFeedbackRecord {
  id: string;
  customerAccountId: string;
  serviceCaseId: string;
  rating: number;
  comment?: string | null;
  createdAt: string;
  updatedAt: string;
}

export type ServiceType =
  | 'REPAIR_HARDWARE'
  | 'DIAGNOSTIC'
  | 'SYSTEM_UPDATE'
  | 'AUTHORIZED_UNLOCK';

export type DossierStatus =
  | 'DRAFT_DEPOSIT'
  | 'AWAITING_RECEPTION'
  | 'RECEIVED'
  | 'DIAGNOSING'
  | 'AWAITING_QUOTE_ACCEPTANCE'
  | 'IN_REPAIR'
  | 'READY_FOR_PICKUP'
  | 'DELIVERED'
  | 'CANCELLED';

export interface AllowedTransition {
  action: string;
  label: string;
  targetStatus: DossierStatus;
  requiresConfirmation?: boolean;
  confirmationText?: string;
  variant: 'primary' | 'secondary' | 'danger';
}

export interface TimelineEvent {
  id: string;
  dossierId: string;
  status: DossierStatus;
  title: string;
  description: string;
  actorName: string;
  actorRole: UserRole | 'system';
  createdAt: string;
}

export interface EvidenceItem {
  id: string;
  dossierId: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  scanStatus: AttachmentScanStatus;
  uploadedBy: string;
  uploadedAt: string;
  caption?: string;
}

export interface DiagnosticRevision {
  id: string;
  dossierId: string;
  version: number;
  summary: string;
  technicalFindings: string[];
  recommendedAction: string;
  estimatedDurationHours: number;
  authorName: string;
  createdAt: string;
  isCurrent: boolean;
}

export interface ClientCaseStatus {
  code: string;
  label: string;
  nextAction: string;
}

export interface QuoteLineItem {
  id: string;
  label: string;
  category: 'PIECE' | 'MAIN_OEUVRE' | 'LOGICIEL' | 'DIAGNOSTIC';
  quantity: number;
  unitPriceUsd: number;
  totalUsd: number;
}

export type QuoteStatus =
  | 'PROPOSED'
  | 'ACCEPTED'
  | 'DECLINED'
  | 'EXPIRED'
  | 'SUPERSEDED';

export interface QuoteRevision {
  id: string;
  dossierId: string;
  dossierReference: string;
  revision: number;
  status: QuoteStatus;
  currency: 'USD' | 'CDF';
  lineItems: QuoteLineItem[];
  subtotalUsd: number;
  taxUsd: number;
  totalUsd: number;
  travelFee?: number;
  terms?: string;
  expiresAt: string;
  createdAt: string;
  decidedAt?: string;
  decisionNote?: string;
  authorName: string;
}

export interface DossierRecord {
  id: string;
  reference: string;
  clientId: string;
  clientName: string;
  deviceId: string;
  deviceLabel: string;
  deviceImei: string;
  serviceType: ServiceType;
  title: string;
  description: string;
  status: DossierStatus;
  revision: number;
  assignedTechnicianId?: string;
  assignedTechnicianName?: string;
  intakeLocation: string;
  createdAt: string;
  updatedAt: string;
  /** Actions calculées et renvoyées exclusivement par le serveur */
  allowedTransitions: AllowedTransition[];
  timeline: TimelineEvent[];
  evidences: EvidenceItem[];
  diagnostics: DiagnosticRevision[];
  quotes: QuoteRevision[];
  clientStatus?: ClientCaseStatus;
}

export interface CreateDossierPayload {
  deviceId: string;
  serviceType: ServiceType;
  title: string;
  description: string;
  intakeLocation: string;
}

export type AttachmentScanStatus =
  | 'PENDING_SCAN'
  | 'QUARANTINED'
  | 'CLEAN'
  | 'BLOCKED';

export interface MessageAttachment {
  id: string;
  fileName: string;
  sizeBytes: number;
  mimeType: string;
  scanStatus: AttachmentScanStatus;
  dossierReference?: string;
  uploadedAt: string;
  senderName: string;
}

export type MessageDeliveryStatus = 'SENT' | 'SENDING' | 'FAILED';

export interface ThreadMessage {
  id: string;
  threadId: string;
  clientId: string;
  senderId: string;
  senderName: string;
  senderRole: UserRole;
  body: string;
  createdAt: string;
  deliveryStatus: MessageDeliveryStatus;
  idempotencyKey: string;
  errorMessage?: string;
  attachments: MessageAttachment[];
  dossierReference?: string;
}

export interface PrivateThread {
  id: string;
  clientId: string;
  clientName: string;
  unreadCount: number;
  lastMessageAt: string;
  messages: ThreadMessage[];
}

export type ConversationStatus = 'OPEN' | 'WAITING_CUSTOMER' | 'WAITING_MMC' | 'RESOLVED' | 'ARCHIVED';

export interface ConversationClientSummary {
  id: string;
  displayName: string;
  email: string | null;
  phone: string | null;
  status: string;
  city: string | null;
  address?: string | null;
  context?: {
    cases: Array<{ id: string; label: string; status: string; href: string }>;
    appointments: Array<{ id: string; label: string; status: string; href: string }>;
    quotes: Array<{ id: string; label: string; status: string; href: string }>;
    warranties: Array<{ id: string; label: string; status: string; href: string }>;
  };
}

export interface ConversationInboxItem {
  id: string;
  clientAccountId: string;
  assignedAgentId: string | null;
  status: ConversationStatus;
  createdAt: string;
  updatedAt: string;
  client: ConversationClientSummary;
  unreadCount: number;
  lastMessage: { id: string; body: string | null; kind: string; createdAt: string; authorName: string } | null;
}

export interface ConversationAgent {
  id: string;
  displayName: string;
  email: string | null;
  roles: string[];
}

export interface ConversationNote {
  id: string;
  conversationId: string;
  authorAccountId: string;
  authorName: string;
  body: string;
  createdAt: string;
}

export interface StaffConversationDetail {
  conversation: { id: string; clientAccountId: string; assignedAgentId: string | null; status: ConversationStatus; createdAt: string; updatedAt: string };
  client: ConversationClientSummary;
  messages: ThreadMessage[];
  notes: ConversationNote[];
  unreadCount: number;
}

export type NotificationCategory =
  | 'DOSSIER'
  | 'QUOTE'
  | 'MESSAGE'
  | 'WARRANTY'
  | 'ACCOUNT';

export interface NotificationItem {
  id: string;
  category: NotificationCategory;
  title: string;
  body: string;
  createdAt: string;
  read: boolean;
  href?: string;
}

export type WarrantyStatus =
  | 'SUBMITTED'
  | 'UNDER_REVIEW'
  | 'APPROVED'
  | 'IN_RESOLUTION'
  | 'RESOLVED'
  | 'REJECTED';

export type WarrantyBackendStatus =
  | 'OPENED'
  | 'TRIAGE'
  | 'EVIDENCE_REQUIRED'
  | 'IN_REVIEW'
  | 'RESOLUTION_OFFERED'
  | 'APPROVED'
  | 'EXECUTING'
  | 'RESOLVED'
  | 'CLOSED'
  | 'CONTESTED';

export type WarrantyResolutionType =
  | 'REPAIR'
  | 'REPLACEMENT'
  | 'RETURN'
  | 'COMMERCIAL_ADJUSTMENT_REVIEW'
  | 'REFUND_REVIEW';

export type WarrantyResolutionStatus = 'OFFERED' | 'ACCEPTED' | 'DECLINED' | 'SUPERSEDED';

export interface WarrantyResolution {
  id: string;
  warrantyCaseId: string;
  revision: number;
  resolutionType: WarrantyResolutionType;
  description: string;
  status: WarrantyResolutionStatus;
  createdBy: string;
  decidedBy?: string | null;
  createdAt: string;
  decidedAt?: string | null;
}

export interface WarrantyClaim {
  id: string;
  reference: string;
  dossierId: string;
  dossierReference: string;
  deviceLabel: string;
  clientId: string;
  clientName: string;
  status: WarrantyStatus;
  backendStatus?: WarrantyBackendStatus;
  revision?: number;
  eligibilityStatus?: string;
  eligible: boolean;
  eligibilityWindowEnd: string;
  reason: string;
  resolutionNote?: string;
  refusalReason?: string;
  evidences: EvidenceItem[];
  createdAt: string;
  updatedAt: string;
}

export interface CreateWarrantyPayload {
  dossierId: string;
  reason: string;
  evidenceRef?: string;
}

export interface OutboxRecord {
  id: string;
  channel: 'IN_APP' | 'SMS' | 'EMAIL';
  recipientLabel: string;
  template: string;
  status: 'QUEUED' | 'DISPATCHED' | 'DELIVERED' | 'FAILED' | 'RETRYING';
  attempts: number;
  lastAttemptAt: string;
  errorSummary?: string;
}

export interface OperationalMetrics {
  openDossiers: number;
  awaitingQuoteAcceptance: number;
  inRepairCount: number;
  pendingWarrantyClaims: number;
  quarantinedAttachments: number;
  failedOutboxCount: number;
}

export interface OperationsOverview {
  generatedAt: string;
  window: { from: string; to: string };
  metrics: {
    openRequests: number;
    blockedRequests: number;
    unassignedRequests: number;
    scheduledAppointments: number;
    activeVisits: number;
  };
  queue: Array<{
    id: string;
    customer: { id: string; name: string };
    service: { id: string; code: string; name: string };
    state: string;
    channel: string;
    priority: string;
    title: string;
    deviceId: string | null;
    serviceCaseId: string | null;
    serviceLocationId: string | null;
    appointmentId: string | null;
    fieldAssignmentId: string | null;
    attention: string[];
    createdAt: string;
    updatedAt: string;
  }>;
  blockedRequests: OperationsOverview['queue'];
  calendar: Array<{
    id: string;
    serviceRequestId: string;
    startsAt: string;
    endsAt: string;
    state: string;
    title: string;
    customer: { id: string; name: string };
  }>;
  activeAssignments: Array<{
    id: string;
    serviceRequestId: string;
    appointmentId: string;
    technician: { id: string; name: string };
    state: string;
    title: string;
    customer: { id: string; name: string };
    location: { label: string; city: string } | null;
  }>;
  technicians: Array<{ id: string; fullName: string; activeAssignments: number }>;
}

export interface ServiceZoneRecord {
  id: string;
  code: string;
  city: string;
  name: string;
  centerLatitude: number;
  centerLongitude: number;
  radiusMeters: number;
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface TechnicianAvailabilityRecord {
  id: string;
  technicianAccountId: string;
  startsAt: string;
  endsAt: string;
  state: 'AVAILABLE' | 'BLOCKED' | string;
  createdBy: string;
  createdAt: string;
}

export interface FieldAssignmentDetail {
  id: string;
  serviceRequestId: string;
  appointmentId: string;
  technicianAccountId: string;
  state: string;
  assignedAt: string;
  startedAt: string | null;
  arrivedAt: string | null;
  completedAt: string | null;
  completionReport: string | null;
  location: {
    label: string;
    addressLine: string;
    city: string;
    latitude: number;
    longitude: number;
    accuracyMeters: number;
  } | null;
}

export interface TechnicianSummary {
  id: string;
  fullName: string;
  specialty: string;
  activeAssignments: number;
}

export interface DashboardSnapshot {
  user: SessionUser;
  activeDossiers: DossierRecord[];
  pendingQuotes: QuoteRevision[];
  unreadNotifications: NotificationItem[];
  devices: DeviceRecord[];
  unreadMessagesCount: number;
}

export interface ProfileUpdatePayload {
  fullName: string;
  phone: string;
  city: string;
  address?: string;
}

export interface RegistrationPayload {
  displayName: string;
  email: string;
  password: string;
  phone?: string;
}

export interface AuthActionResult {
  requested?: boolean;
  verified?: boolean;
  reset?: boolean;
}

/**
 * Registre centralisé des endpoints REST /v1 alignés OpenAPI.
 * Facilite la vérification de parité avec le backend lors du branchement.
 */
export const OPENAPI_V1_ENDPOINTS = {
  authRegister: '/v1/auth/register',
  authLogin: '/v1/auth/login',
  authEmailVerificationRequest: '/v1/auth/email-verification/request',
  authEmailVerificationConfirm: '/v1/auth/email-verification/confirm',
  authPasswordResetRequest: '/v1/auth/password-reset/request',
  authPasswordResetConfirm: '/v1/auth/password-reset/confirm',
  authLogout: '/v1/auth/logout',
  authSession: '/v1/me',
  permissions: '/v1/me/permissions',
  profile: '/v1/me/profile',
  preferences: '/v1/me/preferences',
  sessions: '/v1/me/sessions',
  sessionById: (id: string) => `/v1/me/sessions/${id}`,
  account: '/v1/me/account',
  devices: '/v1/devices',
  publicServices: '/v1/public/services',
  publicServiceById: (id: string) => `/v1/public/services/${id}`,
  serviceRequests: '/v1/service-requests',
  serviceRequestById: (id: string) => `/v1/service-requests/${id}`,
  serviceRequestLocation: (id: string) => `/v1/service-requests/${id}/location`,
  serviceRequestAppointments: (id: string) => `/v1/service-requests/${id}/appointments`,
  serviceRequestProgress: (id: string) => `/v1/service-requests/${id}/progress`,
  serviceRequestAppointmentWindows: (id: string) => `/v1/service-requests/${id}/appointment-windows`,
  appointments: '/v1/appointments',
  appointmentById: (id: string) => `/v1/appointments/${id}`,
  callbackRequests: '/v1/callback-requests',
  staffCallbackRequestStatus: (id: string) => `/v1/staff/callback-requests/${id}/status`,
  serviceCaseFeedback: (id: string) => `/v1/service-cases/${id}/feedback`,
  deviceById: (id: string) => `/v1/devices/${id}`,
  serviceCases: '/v1/service-cases',
  serviceCaseById: (id: string) => `/v1/service-cases/${id}`,
  serviceCaseTransition: (id: string) => `/v1/service-cases/${id}/transitions`,
  serviceCaseAssign: (id: string) => `/v1/staff/service-cases/${id}/assign`,
  serviceCaseDiagnostics: (id: string) => `/v1/service-cases/${id}/diagnostics`,
  staffServiceCaseDiagnostics: (id: string) => `/v1/staff/service-cases/${id}/diagnostics`,
  serviceCaseQuotes: (id: string) => `/v1/service-cases/${id}/quotes`,
  serviceCaseQuoteAccept: (caseId: string, quoteId: string) => `/v1/service-cases/${caseId}/quotes/${quoteId}/accept`,
  serviceCaseQuoteDecline: (caseId: string, quoteId: string) => `/v1/service-cases/${caseId}/quotes/${quoteId}/decline`,
  staffServiceCaseQuotes: (id: string) => `/v1/staff/service-cases/${id}/quotes`,
  messagesThread: '/v1/me/conversation',
  conversationEvents: '/v1/me/conversation/events',
  messages: '/v1/me/conversation/messages',
  messageAttachments: '/v1/me/conversation/attachments',
  messageAttachment: (id: string) => `/v1/me/conversation/attachments/${id}`,
  staffMessagesThread: (accountId: string) => `/v1/staff/customers/${accountId}/conversation`,
  staffConversations: '/v1/staff/conversations',
  staffConversationEvents: '/v1/staff/conversations/events',
  staffConversation: (id: string) => `/v1/staff/conversations/${id}`,
  staffConversationRead: (id: string) => `/v1/staff/conversations/${id}/read`,
  staffConversationAssign: (id: string) => `/v1/staff/conversations/${id}/assign`,
  staffConversationStatus: (id: string) => `/v1/staff/conversations/${id}/status`,
  staffConversationNotes: (id: string) => `/v1/staff/conversations/${id}/notes`,
  staffConversationAgents: '/v1/staff/conversation-agents',
  staffMessages: (accountId: string) => `/v1/staff/customers/${accountId}/conversation/messages`,
  staffMessageAttachments: (accountId: string) => `/v1/staff/customers/${accountId}/conversation/attachments`,
  notifications: '/v1/notifications',
  notificationRead: (id: string) => `/v1/notifications/${id}/read`,
  warranties: '/v1/warranty-cases',
  warrantyById: (id: string) => `/v1/warranty-cases/${id}`,
  warrantyResolutions: (id: string) => `/v1/warranty-cases/${id}/resolutions`,
  warrantyResolutionAccept: (caseId: string, resolutionId: string) => `/v1/warranty-cases/${caseId}/resolutions/${resolutionId}/accept`,
  warrantyResolutionDecline: (caseId: string, resolutionId: string) => `/v1/warranty-cases/${caseId}/resolutions/${resolutionId}/decline`,
  staffWarrantyResolutions: (id: string) => `/v1/staff/warranty-cases/${id}/resolutions`,
  staffWarrantyTransition: (id: string) => `/v1/staff/warranty-cases/${id}/transitions`,
  staffAccounts: '/v1/staff/accounts',
  staffAccount: (id: string) => `/v1/staff/accounts/${id}`,
  staffAccountSuspend: (id: string) => `/v1/staff/accounts/${id}/suspend`,
  staffAttachments: (id: string) => `/v1/staff/attachments/${id}`,
  staffAttachmentsList: '/v1/staff/attachments',
  staffAttachmentScan: (id: string) => `/v1/staff/attachments/${id}/scan`,
  staffOutbox: '/v1/staff/outbox/status',
  staffOperationsOverview: '/v1/staff/operations/overview',
  staffServiceRequestQualify: (id: string) => `/v1/staff/service-requests/${id}/qualify`,
  staffServiceRequestReject: (id: string) => `/v1/staff/service-requests/${id}/reject`,
  staffServiceRequestConvert: (id: string) => `/v1/staff/service-requests/${id}/convert-to-case`,
  staffAppointmentConfirm: (id: string) => `/v1/staff/appointments/${id}/confirm`,
  staffAppointmentReschedule: (id: string) => `/v1/staff/appointments/${id}/reschedule`,
  staffAppointmentCancel: (id: string) => `/v1/staff/appointments/${id}/cancel`,
  staffFieldAssignments: '/v1/staff/field-assignments',
  staffFieldAssignmentEvents: (id: string) => `/v1/staff/field-assignments/${id}/events`,
  staffFieldAssignment: (id: string) => `/v1/staff/field-assignments/${id}`,
  staffServiceZones: '/v1/staff/service-zones',
  staffServiceZone: (id: string) => `/v1/staff/service-zones/${id}`,
  staffTechnicianAvailability: '/v1/staff/technician-availability',
} as const;
