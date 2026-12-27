import type {
  AccountStatus,
  AttachmentScanStatus,
  ClientSummary,
  DeviceRecord,
  DossierRecord,
  MessageAttachment,
  NotificationCategory,
  NotificationItem,
  PermissionKey,
  PrivateThread,
  QuoteRevision,
  SessionUser,
  TechnicianSummary,
  ThreadMessage,
  UserRole,
  WarrantyClaim,
} from '@/lib/types/openapi-v1';

type Raw = Record<string, unknown>;

function text(value: unknown, fallback = ''): string {
  return typeof value === 'string' ? value : fallback;
}

function date(value: unknown, fallback = new Date(0).toISOString()): string {
  return text(value, fallback);
}

function number(value: unknown, fallback = 0): number {
  const parsed = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function accountStatus(value: unknown): AccountStatus {
  const status = text(value).toLowerCase();
  return status === 'suspended' ? 'suspended' : status === 'closed' ? 'closed' : 'active';
}

function role(value: unknown): UserRole {
  const candidate = text(value).toLowerCase();
  return candidate === 'technician' || candidate === 'support' || candidate === 'admin' ? candidate : 'client';
}

export function normalizeSession(raw: unknown, profile?: unknown, permissions?: unknown): SessionUser {
  const source = { ...(raw as Raw), ...(profile as Raw) };
  const roles = Array.isArray((raw as Raw)?.roles) ? ((raw as Raw).roles as unknown[]) : [];
  return {
    id: text(source.id),
    fullName: text(source.displayName, 'Compte MMC'),
    email: text(source.email),
    phone: text(source.phone),
    city: '',
    role: role(roles[0]),
    accountStatus: accountStatus(source.status),
    preferredLanguage: 'fr',
    createdAt: date(source.createdAt),
    permissions: Array.isArray((permissions as Raw)?.permissions)
      ? ((permissions as Raw).permissions as PermissionKey[])
      : [],
  };
}

export function normalizeDevice(raw: unknown): DeviceRecord {
  const source = raw as Raw;
  return {
    id: text(source.id),
    ownerId: text(source.ownerAccountId),
    brand: text(source.brand),
    model: text(source.model),
    storage: '',
    color: '',
    serialOrImei: text(source.imei, text(source.serialNumber)),
    purchaseYear: 0,
    notes: text(source.description),
    archived: false,
    createdAt: date(source.createdAt),
    updatedAt: date(source.updatedAt),
  };
}

function serviceType(value: unknown): DossierRecord['serviceType'] {
  switch (value) {
    case 'REPAIR': return 'REPAIR_HARDWARE';
    case 'UNLOCK': return 'AUTHORIZED_UNLOCK';
    case 'MAINTENANCE': return 'DIAGNOSTIC';
    default: return 'DIAGNOSTIC';
  }
}

function dossierStatus(value: unknown): DossierRecord['status'] {
  switch (value) {
    case 'REQUESTED':
    case 'AWAITING_RECEPTION': return 'DRAFT_DEPOSIT';
    case 'RECEIVED': return 'RECEIVED';
    case 'DIAGNOSIS': return 'DIAGNOSING';
    case 'QUOTED': return 'AWAITING_QUOTE_ACCEPTANCE';
    case 'APPROVED':
    case 'IN_PROGRESS':
    case 'PAUSED':
    case 'BLOCKED': return 'IN_REPAIR';
    case 'QUALITY_CHECK':
    case 'REWORK':
    case 'READY_FOR_RETURN': return 'READY_FOR_PICKUP';
    case 'RETURNED':
    case 'CLOSED': return 'DELIVERED';
    case 'DECLINED': return 'CANCELLED';
    default: return 'DRAFT_DEPOSIT';
  }
}

export function normalizeDossier(raw: unknown): DossierRecord {
  const source = raw as Raw;
  const createdAt = date(source.createdAt);
  return {
    id: text(source.id),
    reference: text(source.id),
    clientId: text(source.customerAccountId),
    clientName: '',
    deviceId: text(source.deviceId),
    deviceLabel: text(source.deviceId),
    deviceImei: '',
    serviceType: serviceType(source.caseType),
    title: text(source.title),
    description: text(source.problemDescription),
    status: dossierStatus(source.state),
    revision: number(source.revision, 0),
    assignedTechnicianId: text(source.assignedTechnicianId) || undefined,
    intakeLocation: '',
    createdAt,
    updatedAt: date(source.updatedAt),
    allowedTransitions: [],
    timeline: [],
    evidences: [],
    diagnostics: [],
    quotes: [],
  };
}

export function normalizeQuote(raw: unknown, dossierId?: string): QuoteRevision {
  const source = raw as Raw;
  if (text(source.currency) === 'CDF') {
    throw new Error('Ce devis CDF nécessite un affichage CDF dédié ; aucune conversion automatique n’est appliquée.');
  }
  const currency = 'USD' as const;
  const totalUsd = number(source.totalMinor) / 100;
  const items = Array.isArray(source.lineItems) ? source.lineItems as Raw[] : [];
  return {
    id: text(source.id),
    dossierId: text(source.serviceCaseId, dossierId),
    dossierReference: text(source.serviceCaseId, dossierId),
    revision: number(source.revision, 1),
    status: text(source.status) === 'ACCEPTED' ? 'ACCEPTED' :
      text(source.status) === 'DECLINED' ? 'DECLINED' :
      text(source.status) === 'EXPIRED' ? 'EXPIRED' :
      text(source.status) === 'SUPERSEDED' ? 'SUPERSEDED' : 'PROPOSED',
    currency,
    lineItems: items.map((item, index) => ({
      id: `${text(source.id)}-${index}`,
      label: text(item.label),
      category: 'PIECE',
      quantity: 1,
      unitPriceUsd: number(item.amountMinor) / 100,
      totalUsd: number(item.amountMinor) / 100,
    })),
    subtotalUsd: totalUsd,
    taxUsd: 0,
    totalUsd,
    expiresAt: date(source.expiresAt),
    createdAt: date(source.issuedAt, date(source.createdAt)),
    decidedAt: text(source.acceptedAt) || undefined,
    authorName: text(source.createdBy),
  };
}

export function normalizeNotification(raw: unknown): NotificationItem {
  const source = raw as Raw;
  const template = text(source.templateKey).toLowerCase();
  const category: NotificationCategory = template.includes('quote') ? 'QUOTE' :
    template.includes('message') ? 'MESSAGE' :
    template.includes('warranty') ? 'WARRANTY' :
    template.includes('account') ? 'ACCOUNT' : 'DOSSIER';
  return {
    id: text(source.id),
    category,
    title: text(source.templateKey, 'Notification MMC'),
    body: JSON.stringify(source.payload ?? {}),
    createdAt: date(source.createdAt),
    read: text(source.status) === 'READ',
    href: text(source.objectReference) || undefined,
  };
}

function scanStatus(value: unknown): AttachmentScanStatus {
  switch (value) {
    case 'SAFE': return 'CLEAN';
    case 'REJECTED': return 'BLOCKED';
    case 'QUARANTINED': return 'QUARANTINED';
    default: return 'PENDING_SCAN';
  }
}

export function normalizeMessage(raw: unknown, conversation: Raw): ThreadMessage {
  const source = raw as Raw;
  const attachments = Array.isArray(source.attachments) ? source.attachments as Raw[] : [];
  const authorId = text(source.authorAccountId);
  return {
    id: text(source.id),
    threadId: text(source.conversationId, text(conversation.id)),
    clientId: text(conversation.clientAccountId),
    senderId: authorId,
    senderName: authorId === text(conversation.clientAccountId) ? 'Vous' : 'Équipe MMC',
    senderRole: authorId === text(conversation.clientAccountId) ? 'client' : 'support',
    body: text(source.body),
    createdAt: date(source.createdAt),
    deliveryStatus: 'SENT',
    idempotencyKey: text(source.clientMessageId, text(source.id)),
    attachments: attachments.map((attachment) => normalizeAttachment(attachment)),
  };
}

export function normalizeAttachment(raw: unknown): MessageAttachment {
  const source = raw as Raw;
  return {
    id: text(source.id),
    fileName: text(source.fileName, text(source.id)),
    sizeBytes: number(source.byteSize),
    mimeType: text(source.mimeType, 'application/octet-stream'),
    scanStatus: scanStatus(source.scanStatus),
    uploadedAt: date(source.createdAt),
    senderName: 'Utilisateur autorisé',
  };
}

export function normalizeConversation(raw: unknown): PrivateThread {
  const source = raw as Raw;
  const conversation = (source.conversation ?? {}) as Raw;
  const messages = Array.isArray(source.messages) ? source.messages : [];
  return {
    id: text(conversation.id),
    clientId: text(conversation.clientAccountId),
    clientName: 'Client MMC',
    unreadCount: 0,
    lastMessageAt: date(conversation.updatedAt),
    messages: messages.map((message) => normalizeMessage(message, conversation)),
  };
}

export function normalizeWarranty(raw: unknown): WarrantyClaim {
  const source = raw as Raw;
  const status = text(source.status);
  return {
    id: text(source.id),
    reference: text(source.id),
    dossierId: text(source.serviceCaseId),
    dossierReference: text(source.serviceCaseId),
    deviceLabel: '',
    clientId: text(source.clientAccountId),
    clientName: '',
    status: status === 'APPROVED' ? 'APPROVED' : status === 'IN_RESOLUTION' ? 'IN_RESOLUTION' :
      status === 'RESOLVED' ? 'RESOLVED' : status === 'REJECTED' ? 'REJECTED' :
      status === 'UNDER_REVIEW' ? 'UNDER_REVIEW' : 'SUBMITTED',
    eligible: text(source.eligibilityStatus) === 'ELIGIBLE',
    eligibilityWindowEnd: '',
    reason: text(source.description),
    evidences: [],
    createdAt: date(source.createdAt),
    updatedAt: date(source.updatedAt),
  };
}

export function normalizeClient(raw: unknown): ClientSummary {
  const source = raw as Raw;
  return {
    id: text(source.id), fullName: text(source.displayName), email: text(source.email), phone: text(source.phone),
    city: '', accountStatus: accountStatus(source.status), deviceCount: 0, activeDossierCount: 0,
    totalSpentUsd: 0, createdAt: date(source.createdAt),
  };
}

export function normalizeTechnician(raw: unknown): TechnicianSummary {
  const source = raw as Raw;
  return { id: text(source.id), fullName: text(source.displayName), specialty: '', activeAssignments: 0 };
}
