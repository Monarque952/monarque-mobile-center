import {
  ApiClientError,
  type ActiveSession,
  type CreateDossierPayload,
  type CreateWarrantyPayload,
  type DemoScenario,
  type DevicePayload,
  type DeviceRecord,
  type DossierRecord,
  type MessageAttachment,
  type NotificationItem,
  type NotificationPreferences,
  type OutboxRecord,
  type PrivateThread,
  type ProfileUpdatePayload,
  type QuoteRevision,
  type SessionUser,
  type ThreadMessage,
  type UserRole,
  type WarrantyClaim,
} from '@/lib/types/openapi-v1';
import {
  INITIAL_ADMIN_EXTRA_DOSSIERS,
  INITIAL_DEVICES,
  INITIAL_DOSSIERS,
  INITIAL_NOTIFICATIONS,
  INITIAL_QUOTES,
  INITIAL_THREAD,
  INITIAL_WARRANTIES,
  MOCK_ATTACHMENTS,
  MOCK_CLIENTS,
  MOCK_METRICS,
  MOCK_OUTBOX,
  MOCK_TECHNICIANS,
  MOCK_USERS,
} from './data';

/**
 * Adaptateur mock isolé en mémoire.
 * Peut être désactivé dès que NEXT_PUBLIC_API_BASE_URL est renseigné
 * et NEXT_PUBLIC_USE_MOCKS="false".
 */

interface MockContextState {
  scenario: DemoScenario;
  role: UserRole;
  userOverrides: Partial<Record<UserRole, SessionUser>>;
  devices: DeviceRecord[];
  dossiers: DossierRecord[];
  quotes: QuoteRevision[];
  thread: PrivateThread;
  notifications: NotificationItem[];
  warranties: WarrantyClaim[];
  attachments: MessageAttachment[];
  outbox: OutboxRecord[];
  notificationPreferences: NotificationPreferences;
  sessions: ActiveSession[];
}

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

const state: MockContextState = {
  scenario: 'nominal',
  role: 'client',
  userOverrides: {},
  devices: clone(INITIAL_DEVICES),
  dossiers: clone([...INITIAL_DOSSIERS, ...INITIAL_ADMIN_EXTRA_DOSSIERS]),
  quotes: clone(INITIAL_QUOTES),
  thread: clone(INITIAL_THREAD),
  notifications: clone(INITIAL_NOTIFICATIONS),
  warranties: clone(INITIAL_WARRANTIES),
  attachments: clone(MOCK_ATTACHMENTS),
  outbox: clone(MOCK_OUTBOX),
  notificationPreferences: { accountId: 'usr-cli-001', inAppEnabled: true, emailEnabled: true, whatsappEnabled: false, updatedAt: '2026-12-28T10:00:00Z' },
  sessions: [{ id: 'mock-session-current', createdAt: '2026-12-28T08:00:00Z', lastSeenAt: '2026-12-28T10:00:00Z', expiresAt: '2026-12-28T20:00:00Z', revokedAt: null }],
};

export function setMockRuntime(scenario: DemoScenario, role: UserRole): void {
  state.scenario = scenario;
  state.role = role;
}

export function resetMockDatabase(): void {
  state.userOverrides = {};
  state.devices = clone(INITIAL_DEVICES);
  state.dossiers = clone([...INITIAL_DOSSIERS, ...INITIAL_ADMIN_EXTRA_DOSSIERS]);
  state.quotes = clone(INITIAL_QUOTES);
  state.thread = clone(INITIAL_THREAD);
  state.notifications = clone(INITIAL_NOTIFICATIONS);
  state.warranties = clone(INITIAL_WARRANTIES);
  state.attachments = clone(MOCK_ATTACHMENTS);
  state.outbox = clone(MOCK_OUTBOX);
  state.notificationPreferences = { accountId: 'usr-cli-001', inAppEnabled: true, emailEnabled: true, whatsappEnabled: false, updatedAt: '2026-12-28T10:00:00Z' };
  state.sessions = [{ id: 'mock-session-current', createdAt: '2026-12-28T08:00:00Z', lastSeenAt: '2026-12-28T10:00:00Z', expiresAt: '2026-12-28T20:00:00Z', revokedAt: null }];
}

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function throwForScenario(scenario: DemoScenario, override?: DemoScenario): void {
  const active = override ?? scenario;
  switch (active) {
    case '401':
      throw new ApiClientError({
        status: 401,
        code: 'UNAUTHORIZED',
        message: 'Session expirée ou non authentifiée (401). Veuillez vous reconnecter.',
        requestId: 'req-demo-401',
      });
    case '403':
      throw new ApiClientError({
        status: 403,
        code: 'FORBIDDEN',
        message: 'Accès refusé par la politique de permissions serveur (403).',
        details: 'Votre rôle actuel ne dispose pas des droits requis pour cette ressource.',
        requestId: 'req-demo-403',
      });
    case '404':
      throw new ApiClientError({
        status: 404,
        code: 'NOT_FOUND',
        message: 'La ressource demandée est introuvable (404).',
        requestId: 'req-demo-404',
      });
    case '409':
      throw new ApiClientError({
        status: 409,
        code: 'REVISION_CONFLICT',
        message:
          'Conflit de révision détecté (409) : une nouvelle version a été publiée entre-temps.',
        details: 'Rechargez le dossier ou le devis pour consulter la révision la plus récente.',
        currentRevision: 4,
        requestId: 'req-demo-409',
      });
    case '422':
      throw new ApiClientError({
        status: 422,
        code: 'VALIDATION_ERROR',
        message: 'Les données transmises n’ont pas été validées par le serveur (422).',
        fieldErrors: [
          { field: 'title', message: 'Le titre doit contenir au moins 6 caractères explicites.' },
          { field: 'serialOrImei', message: 'Format IMEI invalide (15 chiffres attendus).' },
        ],
        requestId: 'req-demo-422',
      });
    case '500':
      throw new ApiClientError({
        status: 500,
        code: 'SERVER_ERROR',
        message: 'Erreur interne temporaire du serveur API /v1 (500).',
        details: 'Aucune donnée n’a été modifiée. Réessayez dans quelques instants.',
        requestId: 'req-demo-500',
        retryable: true,
      });
    case 'suspended':
      throw new ApiClientError({
        status: 403,
        code: 'ACCOUNT_SUSPENDED',
        message: 'Votre compte est temporairement suspendu.',
        details: 'Contactez le support MonarQue Mobile Center pour vérifier votre situation.',
        requestId: 'req-demo-susp',
      });
    case 'closed':
      throw new ApiClientError({
        status: 403,
        code: 'ACCOUNT_CLOSED',
        message: 'Ce compte a été clôturé à la demande de son titulaire.',
        details: 'Les dossiers archivés ne sont plus accessibles depuis cette session.',
        requestId: 'req-demo-closed',
      });
    case 'slow_retry':
      throw new ApiClientError({
        status: 0,
        code: 'NETWORK_TIMEOUT',
        message: 'Connexion lente détectée : délai d’attente dépassé.',
        details: 'Vous pouvez relancer l’appel en conservant la même clé d’idempotence.',
        retryable: true,
      });
    default:
      break;
  }
}

async function gate(options?: { allowLoadingHold?: boolean; skipEmpty?: boolean }): Promise<void> {
  if (state.scenario === 'loading' && options?.allowLoadingHold !== false) {
    // Retourne une latence longue observable par l'utilisateur pour démontrer les skeletons
    await wait(14000);
    return;
  }
  await wait(240);
  if (state.scenario === 'slow_retry') {
    await wait(900);
  }
  if (state.scenario === 'empty' && options?.skipEmpty) {
    return;
  }
  throwForScenario(state.scenario);
}

function currentUser(): SessionUser {
  const base = state.userOverrides[state.role] ?? MOCK_USERS[state.role];
  const user = clone(base);
  if (state.scenario === 'suspended') user.accountStatus = 'suspended';
  if (state.scenario === 'closed') user.accountStatus = 'closed';
  return user;
}

export const mockHandlers = {
  async getSession(): Promise<SessionUser> {
    await gate({ skipEmpty: true });
    return currentUser();
  },

  async login(email: string, role?: UserRole): Promise<SessionUser> {
    await wait(350);
    throwForScenario(state.scenario);
    if (!email.includes('@')) {
      throw new ApiClientError({
        status: 422,
        code: 'VALIDATION_ERROR',
        message: 'Adresse e-mail invalide.',
        fieldErrors: [{ field: 'email', message: 'Saisissez une adresse e-mail valide.' }],
      });
    }
    if (role) {
      state.role = role;
    }
    return currentUser();
  },

  async updateProfile(payload: ProfileUpdatePayload): Promise<SessionUser> {
    await gate({ skipEmpty: true });
    if (!payload.fullName.trim() || payload.fullName.trim().length < 2) {
      throw new ApiClientError({
        status: 422,
        code: 'VALIDATION_ERROR',
        message: 'Validation du profil refusée par le serveur.',
        fieldErrors: [{ field: 'fullName', message: 'Indiquez votre nom complet.' }],
      });
    }
    const updated: SessionUser = {
      ...currentUser(),
      fullName: payload.fullName.trim(),
      phone: payload.phone.trim(),
      city: payload.city.trim(),
      address: payload.address?.trim(),
    };
    state.userOverrides[state.role] = updated;
    return clone(updated);
  },

  async getNotificationPreferences(): Promise<NotificationPreferences> {
    await gate({ skipEmpty: true });
    return clone(state.notificationPreferences);
  },

  async updateNotificationPreferences(payload: Partial<Omit<NotificationPreferences, 'accountId' | 'updatedAt'>>): Promise<NotificationPreferences> {
    await gate({ skipEmpty: true });
    state.notificationPreferences = { ...state.notificationPreferences, ...payload, updatedAt: new Date().toISOString() };
    return clone(state.notificationPreferences);
  },

  async listSessions(): Promise<ActiveSession[]> {
    await gate({ skipEmpty: true });
    return clone(state.sessions.filter((session) => !session.revokedAt));
  },

  async revokeSession(id: string): Promise<{ id: string; revoked: true }> {
    await gate({ skipEmpty: true });
    const session = state.sessions.find((item) => item.id === id && !item.revokedAt);
    if (!session) throw new ApiClientError({ status: 404, code: 'NOT_FOUND', message: 'Session introuvable.' });
    session.revokedAt = new Date().toISOString();
    return { id, revoked: true };
  },

  async closeAccount(): Promise<{ closed: true }> {
    await gate({ skipEmpty: true });
    const updated: SessionUser = { ...currentUser(), accountStatus: 'closed' };
    state.userOverrides[state.role] = updated;
    return { closed: true };
  },

  async getDashboard() {
    await gate();
    if (state.scenario === 'empty') {
      return {
        user: currentUser(),
        activeDossiers: [],
        pendingQuotes: [],
        unreadNotifications: [],
        devices: [],
        unreadMessagesCount: 0,
      };
    }
    const clientDossiers = state.dossiers.filter((d) => d.clientId === 'usr-cli-001');
    return clone({
      user: currentUser(),
      activeDossiers: clientDossiers.filter((d) => d.status !== 'DELIVERED' && d.status !== 'CANCELLED'),
      pendingQuotes: state.quotes.filter((q) => q.status === 'PROPOSED'),
      unreadNotifications: state.notifications.filter((n) => !n.read),
      devices: state.devices.filter((d) => !d.archived),
      unreadMessagesCount: state.thread.unreadCount,
    });
  },

  async listDevices(): Promise<DeviceRecord[]> {
    await gate();
    if (state.scenario === 'empty') return [];
    return clone(state.devices);
  },

  async createDevice(payload: DevicePayload): Promise<DeviceRecord> {
    await gate({ skipEmpty: true });
    if (!/^\d{15}$/.test(payload.serialOrImei.replace(/\s+/g, ''))) {
      throw new ApiClientError({
        status: 422,
        code: 'VALIDATION_ERROR',
        message: 'Le numéro IMEI doit comporter exactement 15 chiffres.',
        fieldErrors: [
          { field: 'serialOrImei', message: 'Saisissez les 15 chiffres de l’IMEI (*#06#).' },
        ],
      });
    }
    const now = new Date().toISOString();
    const record: DeviceRecord = {
      id: `dev-${Date.now().toString(36)}`,
      ownerId: 'usr-cli-001',
      ...payload,
      serialOrImei: payload.serialOrImei.replace(/\s+/g, ''),
      archived: false,
      createdAt: now,
      updatedAt: now,
    };
    state.devices.unshift(record);
    return clone(record);
  },

  async updateDevice(id: string, payload: DevicePayload): Promise<DeviceRecord> {
    await gate({ skipEmpty: true });
    const idx = state.devices.findIndex((d) => d.id === id);
    if (idx === -1) {
      throw new ApiClientError({ status: 404, code: 'NOT_FOUND', message: 'Appareil introuvable.' });
    }
    state.devices[idx] = {
      ...state.devices[idx],
      ...payload,
      updatedAt: new Date().toISOString(),
    };
    return clone(state.devices[idx]);
  },

  async archiveDevice(id: string, archived: boolean): Promise<DeviceRecord> {
    await gate({ skipEmpty: true });
    const idx = state.devices.findIndex((d) => d.id === id);
    if (idx === -1) {
      throw new ApiClientError({ status: 404, code: 'NOT_FOUND', message: 'Appareil introuvable.' });
    }
    state.devices[idx] = {
      ...state.devices[idx],
      archived,
      archivedAt: archived ? new Date().toISOString() : undefined,
      updatedAt: new Date().toISOString(),
    };
    return clone(state.devices[idx]);
  },

  async listDossiers(scope: 'client' | 'admin' = 'client'): Promise<DossierRecord[]> {
    await gate();
    if (state.scenario === 'empty') return [];
    const list =
      scope === 'admin'
        ? state.dossiers
        : state.dossiers.filter((d) => d.clientId === 'usr-cli-001');
    return clone(list);
  },

  async getDossier(id: string): Promise<DossierRecord> {
    await gate();
    const item = state.dossiers.find((d) => d.id === id);
    if (!item) {
      throw new ApiClientError({
        status: 404,
        code: 'NOT_FOUND',
        message: `Le dossier ${id} n’existe pas ou n’est plus accessible.`,
      });
    }
    return clone(item);
  },

  async createDossier(payload: CreateDossierPayload): Promise<DossierRecord> {
    await gate({ skipEmpty: true });
    const device = state.devices.find((d) => d.id === payload.deviceId);
    if (!device) {
      throw new ApiClientError({
        status: 422,
        code: 'VALIDATION_ERROR',
        message: 'Sélectionnez un appareil valide.',
        fieldErrors: [{ field: 'deviceId', message: 'Appareil non reconnu.' }],
      });
    }
    const now = new Date().toISOString();
    const refNumber = String(206 + state.dossiers.length).padStart(4, '0');
    const id = `dos-${Date.now().toString(36)}`;
    const record: DossierRecord = {
      id,
      reference: `MQ-2026-${refNumber}`,
      clientId: 'usr-cli-001',
      clientName: currentUser().fullName,
      deviceId: device.id,
      deviceLabel: `${device.brand} ${device.model} · ${device.storage}`,
      deviceImei: device.serialOrImei,
      serviceType: payload.serviceType,
      title: payload.title.trim(),
      description: payload.description.trim(),
      status: 'DRAFT_DEPOSIT',
      revision: 1,
      intakeLocation: payload.intakeLocation,
      createdAt: now,
      updatedAt: now,
      allowedTransitions: [
        {
          action: 'CANCEL_BY_CLIENT',
          label: 'Annuler le dépôt',
          targetStatus: 'CANCELLED',
          requiresConfirmation: true,
          confirmationText: 'Confirmer l’annulation de cette demande d’intervention ?',
          variant: 'danger',
        },
      ],
      timeline: [
        {
          id: `evt-${Date.now().toString(36)}`,
          dossierId: id,
          status: 'DRAFT_DEPOSIT',
          title: 'Dépôt enregistré',
          description: 'Demande transmise au comptoir sélectionné.',
          actorName: currentUser().fullName,
          actorRole: 'client',
          createdAt: now,
        },
      ],
      evidences: [],
      diagnostics: [],
      quotes: [],
    };
    state.dossiers.unshift(record);
    return clone(record);
  },

  async transitionDossier(
    dossierId: string,
    action: string,
    expectedRevision: number
  ): Promise<DossierRecord> {
    await gate({ skipEmpty: true });
    const idx = state.dossiers.findIndex((d) => d.id === dossierId);
    if (idx === -1) {
      throw new ApiClientError({ status: 404, code: 'NOT_FOUND', message: 'Dossier introuvable.' });
    }
    const target = state.dossiers[idx];
    if (target.revision !== expectedRevision) {
      throw new ApiClientError({
        status: 409,
        code: 'REVISION_CONFLICT',
        message: 'Le dossier a été mis à jour par un autre utilisateur.',
        currentRevision: target.revision,
      });
    }
    const transition = target.allowedTransitions.find((t) => t.action === action);
    if (!transition) {
      throw new ApiClientError({
        status: 403,
        code: 'FORBIDDEN',
        message: 'Cette transition n’est plus autorisée par le serveur.',
      });
    }
    const now = new Date().toISOString();
    target.status = transition.targetStatus;
    target.revision += 1;
    target.updatedAt = now;
    target.timeline.push({
      id: `evt-${Date.now().toString(36)}`,
      dossierId: target.id,
      status: transition.targetStatus,
      title: `Transition : ${transition.label}`,
      description: `État mis à jour vers ${transition.targetStatus} (rév. ${target.revision}).`,
      actorName: currentUser().fullName,
      actorRole: currentUser().role,
      createdAt: now,
    });
    if (transition.targetStatus === 'CANCELLED' || transition.targetStatus === 'DELIVERED') {
      target.allowedTransitions = [];
    } else if (transition.targetStatus === 'DIAGNOSING') {
      target.allowedTransitions = [
        {
          action: 'MARK_READY',
          label: 'Marquer prêt pour restitution',
          targetStatus: 'READY_FOR_PICKUP',
          variant: 'primary',
        },
      ];
    } else if (transition.targetStatus === 'READY_FOR_PICKUP') {
      target.allowedTransitions = [
        {
          action: 'DELIVER',
          label: 'Confirmer restitution client',
          targetStatus: 'DELIVERED',
          requiresConfirmation: true,
          confirmationText: 'Confirmer la remise physique de l’appareil au client ?',
          variant: 'primary',
        },
      ];
    }
    return clone(target);
  },

  async assignTechnician(dossierId: string, technicianId: string): Promise<DossierRecord> {
    await gate({ skipEmpty: true });
    const idx = state.dossiers.findIndex((d) => d.id === dossierId);
    const tech = MOCK_TECHNICIANS.find((t) => t.id === technicianId);
    if (idx === -1 || !tech) {
      throw new ApiClientError({
        status: 404,
        code: 'NOT_FOUND',
        message: 'Dossier ou technicien introuvable.',
      });
    }
    state.dossiers[idx].assignedTechnicianId = tech.id;
    state.dossiers[idx].assignedTechnicianName = tech.fullName;
    state.dossiers[idx].revision += 1;
    state.dossiers[idx].updatedAt = new Date().toISOString();
    return clone(state.dossiers[idx]);
  },

  async listQuotes(): Promise<QuoteRevision[]> {
    await gate();
    if (state.scenario === 'empty') return [];
    return clone(state.quotes);
  },

  async decideQuote(
    quoteId: string,
    decision: 'ACCEPT' | 'DECLINE',
    expectedRevision: number,
    note?: string
  ): Promise<QuoteRevision> {
    await gate({ skipEmpty: true });
    const idx = state.quotes.findIndex((q) => q.id === quoteId);
    if (idx === -1) {
      throw new ApiClientError({ status: 404, code: 'NOT_FOUND', message: 'Devis introuvable.' });
    }
    const quote = state.quotes[idx];
    if (quote.revision !== expectedRevision) {
      throw new ApiClientError({
        status: 409,
        code: 'REVISION_CONFLICT',
        message: 'Une révision plus récente de ce devis existe.',
        currentRevision: quote.revision,
      });
    }
    if (quote.status !== 'PROPOSED') {
      throw new ApiClientError({
        status: 409,
        code: 'REVISION_CONFLICT',
        message: 'Ce devis ne peut plus être modifié dans son état actuel.',
        currentRevision: quote.revision,
      });
    }
    const now = new Date().toISOString();
    quote.status = decision === 'ACCEPT' ? 'ACCEPTED' : 'DECLINED';
    quote.decidedAt = now;
    quote.decisionNote = note?.trim() || undefined;

    const dossier = state.dossiers.find((d) => d.id === quote.dossierId);
    if (dossier) {
      const dq = dossier.quotes.find((q) => q.id === quoteId);
      if (dq) Object.assign(dq, clone(quote));
      if (decision === 'ACCEPT') {
        dossier.status = 'IN_REPAIR';
        dossier.revision += 1;
        dossier.updatedAt = now;
        dossier.allowedTransitions = [];
        dossier.timeline.push({
          id: `evt-q-${Date.now().toString(36)}`,
          dossierId: dossier.id,
          status: 'IN_REPAIR',
          title: `Devis rév. ${quote.revision} accepté (${quote.totalUsd.toFixed(2)} USD)`,
          description: 'L’atelier est autorisé à démarrer la réparation.',
          actorName: currentUser().fullName,
          actorRole: currentUser().role,
          createdAt: now,
        });
      }
    }
    return clone(quote);
  },

  async addDiagnosticRevision(
    dossierId: string,
    summary: string,
    recommendedAction: string
  ): Promise<DossierRecord> {
    await gate({ skipEmpty: true });
    const dossier = state.dossiers.find((d) => d.id === dossierId);
    if (!dossier) {
      throw new ApiClientError({ status: 404, code: 'NOT_FOUND', message: 'Dossier introuvable.' });
    }
    const nextVersion = dossier.diagnostics.length + 1;
    dossier.diagnostics = dossier.diagnostics.map((d) => ({ ...d, isCurrent: false }));
    dossier.diagnostics.unshift({
      id: `diag-${Date.now().toString(36)}`,
      dossierId: dossier.id,
      version: nextVersion,
      summary: summary.trim(),
      technicalFindings: ['Contrôle fonctionnel enregistré par la console interne.'],
      recommendedAction: recommendedAction.trim(),
      estimatedDurationHours: 3,
      authorName: currentUser().fullName,
      createdAt: new Date().toISOString(),
      isCurrent: true,
    });
    dossier.revision += 1;
    dossier.updatedAt = new Date().toISOString();
    return clone(dossier);
  },

  async getThread(scope: 'client' | 'support' = 'client'): Promise<PrivateThread> {
    await gate();
    const user = currentUser();
    if (scope === 'support' && !user.permissions?.includes('messages:support_read')) {
      throw new ApiClientError({
        status: 403,
        code: 'FORBIDDEN',
        message: 'Conversation client masquée (403).',
        details:
          'Conformément au contrat /v1, un technicien ne peut consulter les échanges client sans permission explicite du serveur.',
        requestId: 'req-rbac-msg',
      });
    }
    if (state.scenario === 'empty') {
      return {
        ...clone(state.thread),
        unreadCount: 0,
        messages: [],
      };
    }
    return clone(state.thread);
  },

  async sendMessage(
    body: string,
    idempotencyKey: string,
    attachmentName?: string,
    simulateFail = false
  ): Promise<ThreadMessage> {
    await wait(320);
    if (state.scenario === 'slow_retry' || simulateFail) {
      throw new ApiClientError({
        status: 503,
        code: 'SERVER_ERROR',
        message: 'Échec d’envoi réseau. Réessayez avec la même clé d’idempotence.',
        retryable: true,
      });
    }
    throwForScenario(state.scenario);

    const existing = state.thread.messages.find((m) => m.idempotencyKey === idempotencyKey);
    if (existing) {
      return clone(existing);
    }

    const user = currentUser();
    const now = new Date().toISOString();
    const msg: ThreadMessage = {
      id: `msg-${Date.now().toString(36)}`,
      threadId: state.thread.id,
      clientId: state.thread.clientId,
      senderId: user.id,
      senderName: user.role === 'client' ? user.fullName : `${user.fullName} (Support)`,
      senderRole: user.role,
      body: body.trim(),
      createdAt: now,
      deliveryStatus: 'SENT',
      idempotencyKey,
      dossierReference: 'MQ-2026-0204',
      attachments: attachmentName
        ? [
            {
              id: `att-${Date.now().toString(36)}`,
              fileName: attachmentName,
              sizeBytes: 245760,
              mimeType: 'application/octet-stream',
              scanStatus: 'QUARANTINED',
              dossierReference: 'MQ-2026-0204',
              uploadedAt: now,
              senderName: user.fullName,
            },
          ]
        : [],
    };
    state.thread.messages.push(msg);
    state.thread.lastMessageAt = now;
    if (msg.attachments.length > 0) {
      state.attachments.unshift(msg.attachments[0]);
    }
    return clone(msg);
  },

  async listNotifications(): Promise<NotificationItem[]> {
    await gate();
    if (state.scenario === 'empty') return [];
    return clone(state.notifications);
  },

  async markNotificationRead(id: string): Promise<NotificationItem[]> {
    await gate({ skipEmpty: true });
    state.notifications = state.notifications.map((n) =>
      n.id === id ? { ...n, read: true } : n
    );
    return clone(state.notifications);
  },

  async markAllNotificationsRead(): Promise<NotificationItem[]> {
    await gate({ skipEmpty: true });
    state.notifications = state.notifications.map((n) => ({ ...n, read: true }));
    return clone(state.notifications);
  },

  async listWarranties(): Promise<WarrantyClaim[]> {
    await gate();
    if (state.scenario === 'empty') return [];
    return clone(state.warranties);
  },

  async createWarranty(payload: CreateWarrantyPayload): Promise<WarrantyClaim> {
    await gate({ skipEmpty: true });
    const dossier = state.dossiers.find((d) => d.id === payload.dossierId);
    if (!dossier) {
      throw new ApiClientError({
        status: 422,
        code: 'VALIDATION_ERROR',
        message: 'Sélectionnez un dossier éligible.',
        fieldErrors: [{ field: 'dossierId', message: 'Dossier introuvable.' }],
      });
    }
    const now = new Date().toISOString();
    const record: WarrantyClaim = {
      id: `war-${Date.now().toString(36)}`,
      reference: `SAV-2026-00${42 + state.warranties.length}`,
      dossierId: dossier.id,
      dossierReference: dossier.reference,
      deviceLabel: dossier.deviceLabel,
      clientId: dossier.clientId,
      clientName: dossier.clientName,
      status: 'SUBMITTED',
      eligible: dossier.status === 'DELIVERED',
      eligibilityWindowEnd: '2027-03-01T23:59:59Z',
      reason: payload.reason.trim(),
      evidences: payload.evidenceRef
        ? [
            {
              id: `evi-w-${Date.now().toString(36)}`,
              dossierId: dossier.id,
              fileName: payload.evidenceRef,
              mimeType: 'image/jpeg',
              sizeBytes: 312000,
              scanStatus: 'QUARANTINED',
              uploadedBy: currentUser().fullName,
              uploadedAt: now,
            },
          ]
        : [],
      createdAt: now,
      updatedAt: now,
    };
    state.warranties.unshift(record);
    return clone(record);
  },

  async resolveWarranty(
    id: string,
    status: 'APPROVED' | 'RESOLVED' | 'REJECTED',
    note: string
  ): Promise<WarrantyClaim> {
    await gate({ skipEmpty: true });
    const idx = state.warranties.findIndex((w) => w.id === id);
    if (idx === -1) {
      throw new ApiClientError({ status: 404, code: 'NOT_FOUND', message: 'Dossier SAV introuvable.' });
    }
    state.warranties[idx].status = status;
    state.warranties[idx].updatedAt = new Date().toISOString();
    if (status === 'REJECTED') {
      state.warranties[idx].refusalReason = note;
    } else {
      state.warranties[idx].resolutionNote = note;
    }
    return clone(state.warranties[idx]);
  },

  async getAdminOverview() {
    await gate();
    if (state.scenario === 'empty') {
      return {
        metrics: {
          openDossiers: 0,
          awaitingQuoteAcceptance: 0,
          inRepairCount: 0,
          pendingWarrantyClaims: 0,
          quarantinedAttachments: 0,
          failedOutboxCount: 0,
        },
        recentDossiers: [] as DossierRecord[],
        outbox: [] as OutboxRecord[],
      };
    }
    return clone({
      metrics: {
        ...MOCK_METRICS,
        openDossiers: state.dossiers.filter((d) => d.status !== 'DELIVERED' && d.status !== 'CANCELLED').length,
        quarantinedAttachments: state.attachments.filter(
          (a) => a.scanStatus === 'QUARANTINED' || a.scanStatus === 'PENDING_SCAN'
        ).length,
      },
      recentDossiers: state.dossiers,
      outbox: state.outbox,
    });
  },

  async listClients() {
    await gate();
    if (state.scenario === 'empty') return [];
    return clone(MOCK_CLIENTS);
  },

  async listTechnicians() {
    await gate({ skipEmpty: true });
    return clone(MOCK_TECHNICIANS);
  },

  async listAttachments() {
    await gate();
    if (state.scenario === 'empty') return [];
    return clone(state.attachments);
  },

  async listOutbox() {
    await gate();
    if (state.scenario === 'empty') return [];
    return clone(state.outbox);
  },
};
