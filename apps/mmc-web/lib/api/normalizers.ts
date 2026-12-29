import type {
  AccountStatus,
  ActiveSession,
  AttachmentScanStatus,
  ClientSummary,
  DiagnosticRevision,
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
  WarrantyResolution,
} from '@/lib/types/openapi-v1';

type Raw = Record<string, unknown>;

function text(value: unknown, fallback = ''): string {
  return typeof value === 'string' ? value : fallback;
}

function date(value: unknown, fallback = ''): string {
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
  if (candidate === 'super_admin' || candidate === 'admin') return 'admin';
  return candidate === 'technician' || candidate === 'support' ? candidate : 'client';
}

export function normalizeSession(raw: unknown, profile?: unknown, permissions?: unknown): SessionUser {
  const source = { ...(raw as Raw), ...(profile as Raw) };
  const roles = Array.isArray((raw as Raw)?.roles) ? ((raw as Raw).roles as unknown[]) : [];
  return {
    id: text(source.id),
    fullName: text(source.displayName, 'Compte MMC'),
    email: text(source.email),
    phone: text(source.phone),
    city: text(source.city),
    address: text(source.address) || undefined,
    role: role(roles[0]),
    accountStatus: accountStatus(source.status),
    preferredLanguage: 'fr',
    createdAt: date(source.createdAt),
    permissions: Array.isArray((permissions as Raw)?.permissions)
      ? ((permissions as Raw).permissions as PermissionKey[])
      : [],
  };
}

export function normalizeActiveSession(raw: unknown): ActiveSession {
  const source = raw as Raw;
  return {
    id: text(source.id),
    createdAt: date(source.createdAt),
    lastSeenAt: date(source.lastSeenAt),
    expiresAt: date(source.expiresAt),
    revokedAt: source.revokedAt == null ? null : date(source.revokedAt),
  };
}

export function normalizeDevice(raw: unknown): DeviceRecord {
  const source = raw as Raw;
  return {
    id: text(source.id),
    ownerId: text(source.ownerAccountId),
    brand: text(source.brand),
    model: text(source.model),
    storage: text(source.storage),
    color: text(source.color),
    serialOrImei: text(source.imei, text(source.serialNumber)),
    purchaseYear: number(source.purchaseYear),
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
    case 'REQUESTED': return 'DRAFT_DEPOSIT';
    case 'AWAITING_RECEPTION': return 'AWAITING_RECEPTION';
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

function transitionLabel(state: string): string {
  const labels: Record<string, string> = {
    RECEIVED: 'Marquer réceptionné',
    DIAGNOSIS: 'Démarrer le diagnostic',
    QUOTED: 'Publier le devis',
    APPROVED: 'Valider le dossier',
    DECLINED: 'Refuser le dossier',
    IN_PROGRESS: 'Démarrer la réparation',
    PAUSED: 'Mettre en pause',
    BLOCKED: 'Bloquer le dossier',
    QUALITY_CHECK: 'Lancer le contrôle qualité',
    REWORK: 'Demander une reprise',
    READY_FOR_RETURN: 'Préparer la restitution',
    RETURNED: 'Confirmer la restitution',
    CLOSED: 'Clôturer le dossier',
  };
  return labels[state] ?? `Passer à ${state}`;
}

export function normalizeDossier(raw: unknown): DossierRecord {
  const source = raw as Raw;
  const createdAt = date(source.createdAt);
  const rawTimeline = Array.isArray(source.timeline) ? source.timeline as Raw[] : [];
  const rawTransitions = Array.isArray(source.allowedNextStates) ? source.allowedNextStates.map(String) : [];
  return {
    id: text(source.id),
    reference: text(source.id),
    clientId: text(source.customerAccountId),
    clientName: '',
    deviceId: text(source.deviceId),
    deviceLabel: [text(source.deviceBrand), text(source.deviceModel)].filter(Boolean).join(' ') || text(source.deviceId),
    deviceImei: text(source.deviceImei, text(source.imei)),
    serviceType: serviceType(source.caseType),
    title: text(source.title),
    description: text(source.problemDescription),
    status: dossierStatus(source.state),
    revision: number(source.revision, rawTimeline.length),
    assignedTechnicianId: text(source.assignedTechnicianId) || undefined,
    intakeLocation: '',
    createdAt,
    updatedAt: date(source.updatedAt),
    allowedTransitions: rawTransitions.map((state) => ({
      action: state,
      label: transitionLabel(state),
      targetStatus: dossierStatus(state),
      requiresConfirmation: state === 'DECLINED' || state === 'CLOSED',
      confirmationText: state === 'DECLINED' ? 'Le dossier sera refusé côté serveur.' : undefined,
      variant: state === 'DECLINED' || state === 'BLOCKED' ? 'danger' as const : state === 'CLOSED' || state === 'RETURNED' ? 'secondary' as const : 'primary' as const,
    })),
    timeline: rawTimeline.map((event, index) => ({
      id: text(event.id, `${text(source.id)}-event-${index}`),
      dossierId: text(source.id),
      status: dossierStatus(event.toState),
      title: `État : ${dossierStatus(event.toState)}`,
      description: text(event.reason, text(event.evidenceRef, 'Mise à jour enregistrée par le serveur.')),
      actorName: text(event.actorAccountId, 'Système MMC'),
      actorRole: 'system' as const,
      createdAt: date(event.createdAt),
    })),
    evidences: [],
    diagnostics: [],
    quotes: [],
    clientStatus: (source.clientStatus as DossierRecord['clientStatus']) ?? undefined,
  };
}

export function normalizeQuote(raw: unknown, dossierId?: string): QuoteRevision {
  const source = raw as Raw;
  const currency = text(source.currency) === 'CDF' ? 'CDF' as const : 'USD' as const;
  const totalUsd = number(source.totalMinor) / 100;
  const travelFee = number(source.travelFeeMinor) / 100;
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
    subtotalUsd: totalUsd - travelFee,
    taxUsd: 0,
    totalUsd,
    travelFee,
    terms: text(source.terms),
    expiresAt: date(source.expiresAt),
    createdAt: date(source.issuedAt, date(source.createdAt)),
    decidedAt: text(source.acceptedAt) || undefined,
    authorName: text(source.createdBy),
  };
}

export function normalizeDiagnostic(raw: unknown, dossierId: string, currentRevision: number): DiagnosticRevision {
  const source = raw as Raw;
  const revision = number(source.revision, 1);
  return {
    id: text(source.id),
    dossierId,
    version: revision,
    summary: text(source.summary),
    technicalFindings: text(source.findings).split('\n').map((finding) => finding.trim()).filter(Boolean),
    recommendedAction: text(source.recommendedAction),
    estimatedDurationHours: number(source.estimatedDurationHours),
    authorName: text(source.preparedBy, 'Équipe MMC'),
    createdAt: date(source.createdAt),
    isCurrent: revision === currentRevision,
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
  const status = text(source.status) as WarrantyClaim['backendStatus'];
  const displayStatus: WarrantyClaim['status'] =
    status === 'APPROVED' ? 'APPROVED' :
    status === 'RESOLUTION_OFFERED' || status === 'EXECUTING' ? 'IN_RESOLUTION' :
    status === 'RESOLVED' || status === 'CLOSED' ? 'RESOLVED' :
    status === 'CONTESTED' ? 'REJECTED' :
    status === 'TRIAGE' || status === 'EVIDENCE_REQUIRED' || status === 'IN_REVIEW' ? 'UNDER_REVIEW' : 'SUBMITTED';
  return {
    id: text(source.id),
    reference: text(source.id),
    dossierId: text(source.serviceCaseId),
    dossierReference: text(source.serviceCaseId),
    deviceLabel: '',
    clientId: text(source.clientAccountId),
    clientName: '',
    status: displayStatus,
    backendStatus: status,
    revision: number(source.revision, 1),
    eligibilityStatus: text(source.eligibilityStatus),
    eligible: text(source.eligibilityStatus) === 'ELIGIBLE',
    eligibilityWindowEnd: '',
    reason: text(source.description),
    evidences: [],
    createdAt: date(source.createdAt),
    updatedAt: date(source.updatedAt),
  };
}

export function normalizeWarrantyResolution(raw: unknown): WarrantyResolution {
  const source = raw as Raw;
  return {
    id: text(source.id),
    warrantyCaseId: text(source.warrantyCaseId),
    revision: number(source.revision, 1),
    resolutionType: text(source.resolutionType, 'REPAIR') as WarrantyResolution['resolutionType'],
    description: text(source.description),
    status: text(source.status, 'OFFERED') as WarrantyResolution['status'],
    createdBy: text(source.createdBy),
    decidedBy: text(source.decidedBy) || null,
    createdAt: date(source.createdAt),
    decidedAt: text(source.decidedAt) || null,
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
