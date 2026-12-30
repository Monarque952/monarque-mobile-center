import { API_CONFIG, shouldUseMocks } from './config';
import { httpDownload, httpRequest } from './http-client';
import { mockHandlers } from '@/lib/mocks/mock-adapter';
import {
  normalizeClient,
  normalizeConversation,
  normalizeDevice,
  normalizeDiagnostic,
  normalizeDossier,
  normalizeAttachment,
  normalizeNotification,
  normalizeQuote,
  normalizeSession,
  normalizeTechnician,
  normalizeWarranty,
  normalizeWarrantyResolution,
  normalizeActiveSession,
} from './normalizers';
import {
  OPENAPI_V1_ENDPOINTS,
  type ClientSummary,
  type CreateDossierPayload,
  type CreateWarrantyPayload,
  type DashboardSnapshot,
  type DevicePayload,
  type DeviceRecord,
  type DossierRecord,
  type MessageAttachment,
  type NotificationItem,
  type OperationalMetrics,
  type OperationsOverview,
  type OutboxRecord,
  type PrivateThread,
  type ConversationInboxItem,
  type ConversationAgent,
  type StaffConversationDetail,
  type ConversationNote,
  type ConversationStatus,
  type ProfileUpdatePayload,
  type RegistrationPayload,
  type AuthActionResult,
  type CallbackRequestRecord,
  type CallbackRequestChannel,
  type QuoteRevision,
  type SessionUser,
  type ServiceCatalogItem,
  type AppointmentRecord,
  type AppointmentWindow,
  type CreateServiceLocationPayload,
  type ServiceLocationRecord,
  type ServiceProgressRecord,
  type ServiceRequestChannel,
  type ServiceRequestRecord,
  type ServiceFeedbackRecord,
  type FieldAssignmentDetail,
  type ServiceZoneRecord,
  type TechnicianAvailabilityRecord,
  type TechnicianSummary,
  type ThreadMessage,
  type UserRole,
  type WarrantyClaim,
  type WarrantyResolution,
  type ActiveSession,
  type NotificationPreferences,
  type StaffAccountRecord,
} from '@/lib/types/openapi-v1';

/**
 * Couche API regroupée par domaine — MonarQue Mobile Center.
 * Aucun composant UI ne doit appeler `fetch` directement.
 * Les mocks sont court-circuités automatiquement lorsque
 * NEXT_PUBLIC_API_BASE_URL est défini et NEXT_PUBLIC_USE_MOCKS="false".
 */

export const authApi = {
  getSession(): Promise<SessionUser> {
    if (shouldUseMocks()) return mockHandlers.getSession();
    return Promise.all([
      httpRequest<unknown>(OPENAPI_V1_ENDPOINTS.authSession),
      httpRequest<unknown>(OPENAPI_V1_ENDPOINTS.profile),
      httpRequest<unknown>(OPENAPI_V1_ENDPOINTS.permissions),
    ]).then(([me, profile, permissions]) => normalizeSession(me, profile, permissions));
  },
  login(email: string, password: string, demoRole?: UserRole): Promise<SessionUser> {
    if (shouldUseMocks()) return mockHandlers.login(email, demoRole);
    return httpRequest<unknown>(OPENAPI_V1_ENDPOINTS.authLogin, {
      method: 'POST',
      body: { email, password },
    }).then(() => authApi.getSession());
  },
  register(payload: RegistrationPayload): Promise<AuthActionResult & { id?: string }> {
    if (shouldUseMocks()) {
      return Promise.reject(new Error('L’inscription est disponible uniquement avec l’API réelle.'));
    }
    return httpRequest<AuthActionResult & { id?: string }>(OPENAPI_V1_ENDPOINTS.authRegister, {
      method: 'POST',
      body: payload,
    });
  },
  requestEmailVerification(email: string): Promise<AuthActionResult> {
    if (shouldUseMocks()) return Promise.resolve({ requested: true });
    return httpRequest<AuthActionResult>(OPENAPI_V1_ENDPOINTS.authEmailVerificationRequest, {
      method: 'POST', body: { email },
    });
  },
  confirmEmailVerification(token: string): Promise<AuthActionResult> {
    if (shouldUseMocks()) return Promise.resolve({ verified: true });
    return httpRequest<AuthActionResult>(OPENAPI_V1_ENDPOINTS.authEmailVerificationConfirm, {
      method: 'POST', body: { token },
    });
  },
  requestPasswordReset(email: string): Promise<AuthActionResult> {
    if (shouldUseMocks()) return Promise.resolve({ requested: true });
    return httpRequest<AuthActionResult>(OPENAPI_V1_ENDPOINTS.authPasswordResetRequest, {
      method: 'POST', body: { email },
    });
  },
  confirmPasswordReset(token: string, password: string): Promise<AuthActionResult> {
    if (shouldUseMocks()) return Promise.resolve({ reset: true });
    return httpRequest<AuthActionResult>(OPENAPI_V1_ENDPOINTS.authPasswordResetConfirm, {
      method: 'POST', body: { token, password },
    });
  },
  logout(): Promise<void> {
    if (shouldUseMocks()) return Promise.resolve();
    return httpRequest(OPENAPI_V1_ENDPOINTS.authLogout, { method: 'POST' }).then(() => undefined);
  },
};

export const profileApi = {
  getPreferences(): Promise<NotificationPreferences> {
    if (shouldUseMocks()) return mockHandlers.getNotificationPreferences();
    return httpRequest<NotificationPreferences>(OPENAPI_V1_ENDPOINTS.preferences);
  },
  updatePreferences(payload: Partial<Omit<NotificationPreferences, 'accountId' | 'updatedAt'>>): Promise<NotificationPreferences> {
    if (shouldUseMocks()) return mockHandlers.updateNotificationPreferences(payload);
    return httpRequest<NotificationPreferences>(OPENAPI_V1_ENDPOINTS.preferences, { method: 'PATCH', body: payload });
  },
  listSessions(): Promise<ActiveSession[]> {
    if (shouldUseMocks()) return mockHandlers.listSessions();
    return httpRequest<unknown[]>(OPENAPI_V1_ENDPOINTS.sessions).then((items) => items.map(normalizeActiveSession));
  },
  revokeSession(id: string): Promise<{ id: string; revoked: true }> {
    if (shouldUseMocks()) return mockHandlers.revokeSession(id);
    return httpRequest<{ id: string; revoked: true }>(OPENAPI_V1_ENDPOINTS.sessionById(id), { method: 'DELETE' });
  },
  update(payload: ProfileUpdatePayload): Promise<SessionUser> {
    if (shouldUseMocks()) return mockHandlers.updateProfile(payload);
    return httpRequest<unknown>(OPENAPI_V1_ENDPOINTS.profile, {
      method: 'PATCH',
      body: { displayName: payload.fullName, phone: payload.phone, city: payload.city, address: payload.address },
    }).then(() => authApi.getSession());
  },
  closeAccount(confirmationText: string): Promise<{ closed: true }> {
    if (shouldUseMocks()) return mockHandlers.closeAccount();
    void confirmationText;
    return httpRequest<{ id: string; status: string }>(OPENAPI_V1_ENDPOINTS.account, {
      method: 'DELETE',
      body: { confirmation: confirmationText },
    }).then(() => ({ closed: true as const }));
  },
};

export const dashboardApi = {
  getSnapshot(): Promise<DashboardSnapshot> {
    if (shouldUseMocks()) return mockHandlers.getDashboard();
    return Promise.all([
      authApi.getSession(),
      devicesApi.list(),
      dossiersApi.list(),
      notificationsApi.list(),
    ]).then(([user, devices, activeDossiers, unreadNotifications]) => ({
      user,
      devices,
      activeDossiers,
      unreadNotifications: unreadNotifications.filter((item) => !item.read),
      pendingQuotes: activeDossiers.flatMap((dossier) => dossier.quotes.filter((quote) => quote.status === 'PROPOSED')),
      unreadMessagesCount: 0,
    }));
  },
};

export const devicesApi = {
  list(): Promise<DeviceRecord[]> {
    if (shouldUseMocks()) return mockHandlers.listDevices();
    return httpRequest<unknown[]>(OPENAPI_V1_ENDPOINTS.devices).then((items) => items.map(normalizeDevice));
  },
  create(payload: DevicePayload): Promise<DeviceRecord> {
    if (shouldUseMocks()) return mockHandlers.createDevice(payload);
    return httpRequest<unknown>(OPENAPI_V1_ENDPOINTS.devices, {
      method: 'POST',
      body: { category: 'SMARTPHONE', brand: payload.brand, model: payload.model, serialNumber: payload.serialOrImei, imei: payload.serialOrImei, storage: payload.storage, color: payload.color, purchaseYear: payload.purchaseYear, description: payload.notes },
    }).then(normalizeDevice);
  },
  update(id: string, payload: DevicePayload): Promise<DeviceRecord> {
    if (shouldUseMocks()) return mockHandlers.updateDevice(id, payload);
    return httpRequest<unknown>(OPENAPI_V1_ENDPOINTS.deviceById(id), {
      method: 'PATCH',
      body: { brand: payload.brand, model: payload.model, serialNumber: payload.serialOrImei, imei: payload.serialOrImei, storage: payload.storage, color: payload.color, purchaseYear: payload.purchaseYear, description: payload.notes },
    }).then(normalizeDevice);
  },
  setArchived(id: string, archived: boolean): Promise<DeviceRecord> {
    if (shouldUseMocks()) return mockHandlers.archiveDevice(id, archived);
    return httpRequest<unknown>(OPENAPI_V1_ENDPOINTS.deviceById(id), {
      method: 'DELETE',
    }).then((result) => ({ ...normalizeDevice(result), archived }));
  },
};

export const servicesApi = {
  list(): Promise<ServiceCatalogItem[]> {
    if (shouldUseMocks()) return Promise.resolve([
      { id: 'demo-repair', code: 'SMARTPHONE_REPAIR', category: 'REPAIR', name: 'Réparation de smartphone', description: 'Diagnostic et réparation de votre téléphone.', defaultCaseType: 'REPAIR', requiresDevice: true, active: true },
      { id: 'demo-software', code: 'SYSTEM_UPDATE', category: 'SOFTWARE', name: 'Mise à jour et restauration', description: 'Mise à jour, restauration et assistance logicielle.', defaultCaseType: 'MAINTENANCE', requiresDevice: true, active: true },
      { id: 'demo-diagnostic', code: 'DIAGNOSTIC', category: 'DIAGNOSTIC', name: 'Diagnostic complet', description: 'Identifiez la cause d’une panne ou d’un comportement anormal.', defaultCaseType: 'DIAGNOSTIC', requiresDevice: true, active: true },
    ]);
    return httpRequest<ServiceCatalogItem[]>(OPENAPI_V1_ENDPOINTS.publicServices);
  },
};

export const serviceRequestsApi = {
  list(): Promise<ServiceRequestRecord[]> {
    if (shouldUseMocks()) return Promise.resolve([]);
    return httpRequest<ServiceRequestRecord[]>(OPENAPI_V1_ENDPOINTS.serviceRequests);
  },
  create(payload: { serviceId: string; deviceId?: string; channel: ServiceRequestChannel; title: string; problemDescription: string; source?: 'DIRECT' | 'REFERRAL' | 'CAMPAIGN' | 'STAFF'; campaignCode?: string; referralCode?: string }): Promise<ServiceRequestRecord> {
    if (shouldUseMocks()) return Promise.resolve({ id: `demo-request-${Date.now()}`, customerAccountId: 'demo-client', serviceId: payload.serviceId, deviceId: payload.deviceId, channel: payload.channel, title: payload.title, problemDescription: payload.problemDescription, priority: 'NORMAL', source: payload.source ?? 'DIRECT', campaignCode: payload.campaignCode, referralCode: payload.referralCode, state: 'SUBMITTED', revision: 1, service: null, clientStatus: { code: 'RECEIVED', label: 'Demande reçue', nextAction: 'WAIT_FOR_MMC' }, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() });
    return httpRequest<ServiceRequestRecord>(OPENAPI_V1_ENDPOINTS.serviceRequests, { method: 'POST', body: payload });
  },
  getLocation(requestId: string): Promise<ServiceLocationRecord> {
    if (shouldUseMocks()) return Promise.reject(new Error('Aucun lieu domicile de démonstration pour cette demande.'));
    return httpRequest<ServiceLocationRecord>(OPENAPI_V1_ENDPOINTS.serviceRequestLocation(requestId));
  },
  saveLocation(requestId: string, payload: CreateServiceLocationPayload): Promise<ServiceLocationRecord> {
    return httpRequest<ServiceLocationRecord>(OPENAPI_V1_ENDPOINTS.serviceRequestLocation(requestId), { method: 'POST', body: payload });
  },
  archiveLocation(requestId: string): Promise<{ id: string; archived: true }> {
    if (shouldUseMocks()) return Promise.resolve({ id: requestId, archived: true as const });
    return httpRequest<{ id: string; archived: true }>(OPENAPI_V1_ENDPOINTS.serviceRequestLocation(requestId), { method: 'DELETE' });
  },
  requestAppointment(requestId: string, payload: { startsAt: string; endsAt: string }): Promise<AppointmentRecord> {
    if (shouldUseMocks()) return Promise.resolve({ id: `demo-appointment-${Date.now()}`, serviceRequestId: requestId, startsAt: payload.startsAt, endsAt: payload.endsAt, state: 'REQUESTED', requestedBy: 'demo-client', revision: 1, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() });
    return httpRequest<AppointmentRecord>(OPENAPI_V1_ENDPOINTS.serviceRequestAppointments(requestId), { method: 'POST', body: payload });
  },
  listAppointments(): Promise<AppointmentRecord[]> {
    if (shouldUseMocks()) return Promise.resolve([]);
    return httpRequest<AppointmentRecord[]>(OPENAPI_V1_ENDPOINTS.appointments);
  },
  getAppointment(id: string): Promise<AppointmentRecord> {
    if (shouldUseMocks()) return Promise.reject(new Error(`Rendez-vous ${id} introuvable dans la démonstration.`));
    return httpRequest<AppointmentRecord>(OPENAPI_V1_ENDPOINTS.appointmentById(id));
  },
  getProgress(requestId: string): Promise<ServiceProgressRecord> {
    if (shouldUseMocks()) return Promise.resolve({ serviceRequestId: requestId, requestState: 'SUBMITTED', appointment: null, assignment: null });
    return httpRequest<ServiceProgressRecord>(OPENAPI_V1_ENDPOINTS.serviceRequestProgress(requestId));
  },
  listAppointmentWindows(requestId: string): Promise<AppointmentWindow[]> {
    if (shouldUseMocks()) return Promise.resolve([]);
    return httpRequest<AppointmentWindow[]>(OPENAPI_V1_ENDPOINTS.serviceRequestAppointmentWindows(requestId));
  },
};

export const engagementApi = {
  createCallback(payload: { serviceRequestId?: string; reason: string; preferredChannel: CallbackRequestChannel }): Promise<CallbackRequestRecord> {
    if (shouldUseMocks()) return Promise.resolve({ id: `demo-callback-${Date.now()}`, customerAccountId: 'demo-client', serviceRequestId: payload.serviceRequestId, reason: payload.reason, preferredChannel: payload.preferredChannel, status: 'OPEN', createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() });
    return httpRequest<CallbackRequestRecord>(OPENAPI_V1_ENDPOINTS.callbackRequests, { method: 'POST', body: payload });
  },
  listCallbacks(): Promise<CallbackRequestRecord[]> {
    if (shouldUseMocks()) return Promise.resolve([]);
    return httpRequest<CallbackRequestRecord[]>(OPENAPI_V1_ENDPOINTS.callbackRequests);
  },
  getFeedback(serviceCaseId: string): Promise<ServiceFeedbackRecord | null> {
    if (shouldUseMocks()) return Promise.resolve(null);
    return httpRequest<ServiceFeedbackRecord | null>(OPENAPI_V1_ENDPOINTS.serviceCaseFeedback(serviceCaseId));
  },
  createFeedback(serviceCaseId: string, payload: { rating: number; comment?: string }): Promise<ServiceFeedbackRecord> {
    if (shouldUseMocks()) return Promise.resolve({ id: `demo-feedback-${Date.now()}`, customerAccountId: 'demo-client', serviceCaseId, rating: payload.rating, comment: payload.comment, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() });
    return httpRequest<ServiceFeedbackRecord>(OPENAPI_V1_ENDPOINTS.serviceCaseFeedback(serviceCaseId), { method: 'POST', body: payload });
  },
};

export const dossiersApi = {
  list(scope: 'client' | 'admin' = 'client'): Promise<DossierRecord[]> {
    if (shouldUseMocks()) return mockHandlers.listDossiers(scope);
    return httpRequest<unknown[]>(OPENAPI_V1_ENDPOINTS.serviceCases).then((items) => items.map(normalizeDossier));
  },
  getById(id: string): Promise<DossierRecord> {
    if (shouldUseMocks()) return mockHandlers.getDossier(id);
    return Promise.all([
      httpRequest<unknown>(OPENAPI_V1_ENDPOINTS.serviceCaseById(id)),
      httpRequest<unknown[]>(OPENAPI_V1_ENDPOINTS.serviceCaseQuotes(id)),
      httpRequest<unknown[]>(OPENAPI_V1_ENDPOINTS.serviceCaseDiagnostics(id)),
    ]).then(([raw, quotes, diagnostics]) => {
      const dossier = normalizeDossier(raw);
      const currentRevision = diagnostics.reduce<number>(
        (maximum, item) => Math.max(maximum, Number((item as { revision?: number }).revision ?? 0)),
        0,
      );
      return {
        ...dossier,
        quotes: quotes.map((quote) => normalizeQuote(quote, id)),
        diagnostics: diagnostics.map((diagnostic) => normalizeDiagnostic(
          diagnostic,
          id,
          currentRevision,
        )),
      };
    });
  },
  create(payload: CreateDossierPayload): Promise<DossierRecord> {
    if (shouldUseMocks()) return mockHandlers.createDossier(payload);
    return httpRequest<unknown>(OPENAPI_V1_ENDPOINTS.serviceCases, {
      method: 'POST',
      body: { deviceId: payload.deviceId, caseType: payload.serviceType === 'AUTHORIZED_UNLOCK' ? 'UNLOCK' : payload.serviceType === 'REPAIR_HARDWARE' ? 'REPAIR' : 'MAINTENANCE', title: payload.title, problemDescription: payload.description },
    }).then(normalizeDossier);
  },
  transition(
    dossierId: string,
    action: string,
    expectedRevision: number
  ): Promise<DossierRecord> {
    if (shouldUseMocks()) return mockHandlers.transitionDossier(dossierId, action, expectedRevision);
    return httpRequest<unknown>(OPENAPI_V1_ENDPOINTS.serviceCaseTransition(dossierId), {
      method: 'POST',
      body: { toState: action, correlationId: `frontend-${expectedRevision}` },
    }).then(normalizeDossier);
  },
  addDiagnostic(
    dossierId: string,
    summary: string,
    recommendedAction: string,
    findings = summary,
  ): Promise<DossierRecord> {
    if (shouldUseMocks()) return mockHandlers.addDiagnosticRevision(dossierId, summary, recommendedAction);
    return httpRequest<unknown>(OPENAPI_V1_ENDPOINTS.staffServiceCaseDiagnostics(dossierId), {
      method: 'POST',
      body: { summary, findings, recommendedAction },
    }).then(() => dossiersApi.getById(dossierId));
  },
};

export const quotesApi = {
  list(): Promise<QuoteRevision[]> {
    if (shouldUseMocks()) return mockHandlers.listQuotes();
    return dossiersApi.list().then((dossiers) => Promise.all(
      dossiers.map((dossier) => httpRequest<unknown[]>(OPENAPI_V1_ENDPOINTS.serviceCaseQuotes(dossier.id))
        .then((quotes) => quotes.map((quote) => normalizeQuote(quote, dossier.id))),
      ),
    ).then((groups) => groups.flat()));
  },
  decide(
    quoteId: string,
    decision: 'ACCEPT' | 'DECLINE',
    expectedRevision: number,
  ): Promise<QuoteRevision> {
    if (shouldUseMocks()) return mockHandlers.decideQuote(quoteId, decision, expectedRevision);
    return dossiersApi.list().then((dossiers) => {
      const quote = dossiers.flatMap((dossier) => dossier.quotes).find((item) => item.id === quoteId);
      if (!quote) throw new Error(`Devis introuvable: ${quoteId}`);
      const endpoint = decision === 'ACCEPT'
        ? OPENAPI_V1_ENDPOINTS.serviceCaseQuoteAccept(quote.dossierId, quoteId)
        : OPENAPI_V1_ENDPOINTS.serviceCaseQuoteDecline(quote.dossierId, quoteId);
      return httpRequest<unknown>(endpoint, {
        method: 'POST',
      }).then((result) => normalizeQuote((result as { quote?: unknown }).quote ?? result, quote.dossierId));
    });
  },
  create(
    dossierId: string,
    payload: { currency: 'USD' | 'CDF'; totalMinor: string; travelFeeMinor: string; lineItems: Array<{ label: string; amountMinor: string }>; terms: string; expiresAt?: string },
  ): Promise<QuoteRevision> {
    if (shouldUseMocks()) return Promise.reject(new Error('La création réelle d’un devis nécessite l’API configurée.'));
    return httpRequest<unknown>(OPENAPI_V1_ENDPOINTS.staffServiceCaseQuotes(dossierId), {
      method: 'POST',
      body: payload,
    }).then((result) => normalizeQuote(result, dossierId));
  },
};

export const messagesApi = {
  subscribeEvents(audience: 'client' | 'staff', onUpdate: () => void): () => void {
    if (shouldUseMocks() || typeof window === 'undefined' || typeof EventSource === 'undefined') return () => undefined;
    const path = audience === 'staff' ? OPENAPI_V1_ENDPOINTS.staffConversationEvents : OPENAPI_V1_ENDPOINTS.conversationEvents;
    const source = new EventSource(`${API_CONFIG.baseUrl}${path}`, { withCredentials: true });
    const handleUpdate = () => onUpdate();
    source.addEventListener('conversation.updated', handleUpdate);
    source.onerror = () => undefined;
    return () => {
      source.removeEventListener('conversation.updated', handleUpdate);
      source.close();
    };
  },
  listStaffConversations(filters: { status?: ConversationStatus; assignedTo?: string; unread?: boolean; q?: string } = {}): Promise<{ items: ConversationInboxItem[]; nextCursor: string | null }> {
    if (shouldUseMocks()) return Promise.resolve({ items: [], nextCursor: null });
    const params = new URLSearchParams();
    if (filters.status) params.set('status', filters.status);
    if (filters.assignedTo) params.set('assignedTo', filters.assignedTo);
    if (filters.unread) params.set('unread', 'true');
    if (filters.q?.trim()) params.set('q', filters.q.trim());
    const query = params.toString();
    return httpRequest<{ items: ConversationInboxItem[]; nextCursor: string | null }>(`${OPENAPI_V1_ENDPOINTS.staffConversations}${query ? `?${query}` : ''}`);
  },
  listConversationAgents(): Promise<ConversationAgent[]> {
    if (shouldUseMocks()) return Promise.resolve([]);
    return httpRequest<ConversationAgent[]>(OPENAPI_V1_ENDPOINTS.staffConversationAgents);
  },
  getStaffConversation(id: string): Promise<StaffConversationDetail> {
    if (shouldUseMocks()) return Promise.reject(new Error('La conversation équipe nécessite l’API configurée.'));
    return httpRequest<StaffConversationDetail>(OPENAPI_V1_ENDPOINTS.staffConversation(id)).then((detail) => ({
      ...detail,
      messages: detail.messages.map((message) => normalizeConversation({ conversation: detail.conversation, messages: [message] }).messages[0]),
    }));
  },
  markStaffConversationRead(id: string): Promise<void> {
    if (shouldUseMocks()) return Promise.resolve();
    return httpRequest<void>(OPENAPI_V1_ENDPOINTS.staffConversationRead(id), { method: 'POST' });
  },
  assignStaffConversation(id: string, assignedAgentId: string | null): Promise<void> {
    if (shouldUseMocks()) return Promise.resolve();
    return httpRequest<void>(OPENAPI_V1_ENDPOINTS.staffConversationAssign(id), { method: 'POST', body: { assignedAgentId } });
  },
  setStaffConversationStatus(id: string, status: ConversationStatus): Promise<void> {
    if (shouldUseMocks()) return Promise.resolve();
    return httpRequest<void>(OPENAPI_V1_ENDPOINTS.staffConversationStatus(id), { method: 'POST', body: { status } });
  },
  listConversationNotes(id: string): Promise<ConversationNote[]> {
    if (shouldUseMocks()) return Promise.resolve([]);
    return httpRequest<ConversationNote[]>(OPENAPI_V1_ENDPOINTS.staffConversationNotes(id));
  },
  addConversationNote(id: string, body: string): Promise<ConversationNote> {
    if (shouldUseMocks()) return Promise.reject(new Error('Les notes internes nécessitent l’API configurée.'));
    return httpRequest<ConversationNote>(OPENAPI_V1_ENDPOINTS.staffConversationNotes(id), { method: 'POST', body: { body } });
  },
  getThread(scope: 'client' | 'support' = 'client', accountId?: string): Promise<PrivateThread> {
    if (shouldUseMocks()) return mockHandlers.getThread(scope);
    if (scope === 'support' && !accountId) {
      return Promise.reject(new Error('Un identifiant client est requis pour ouvrir une conversation support.'));
    }
    const endpoint =
      scope === 'support'
        ? OPENAPI_V1_ENDPOINTS.staffMessagesThread(accountId as string)
        : OPENAPI_V1_ENDPOINTS.messagesThread;
    return httpRequest<unknown>(endpoint).then(normalizeConversation);
  },
  send(
    body: string,
    idempotencyKey: string,
    attachment?: File,
    simulateFail = false,
    scope: 'client' | 'support' = 'client',
    accountId?: string,
  ): Promise<ThreadMessage> {
    if (shouldUseMocks()) return mockHandlers.sendMessage(body, idempotencyKey, attachment?.name, simulateFail);
    if (scope === 'support' && !accountId) {
      return Promise.reject(new Error('Un identifiant client est requis pour envoyer un message support.'));
    }
    const endpoint = scope === 'support'
      ? OPENAPI_V1_ENDPOINTS.staffMessages(accountId as string)
      : OPENAPI_V1_ENDPOINTS.messages;
    const upload = attachment
      ? messagesApi.uploadAttachment(attachment, scope, accountId)
      : Promise.resolve<{ id: string } | undefined>(undefined);
    return upload.then((uploaded) => httpRequest<unknown>(endpoint, {
      method: 'POST',
      body: {
        kind: uploaded ? messageKindForMime(attachment?.type) : 'TEXT',
        clientMessageId: idempotencyKey,
        body,
        ...(uploaded ? { attachmentIds: [uploaded.id] } : {}),
      },
    })).then((message) => normalizeConversation({ conversation: {}, messages: [message] }).messages[0]);
  },
  async uploadAttachment(file: File, scope: 'client' | 'support' = 'client', accountId?: string): Promise<{ id: string; scanStatus: string }> {
    if (shouldUseMocks()) return { id: `mock-${file.name}`, scanStatus: 'QUARANTINED' };
    if (scope === 'support' && !accountId) {
      throw new Error('Un identifiant client est requis pour téléverser une pièce jointe support.');
    }
    const bytes = new Uint8Array(await file.arrayBuffer());
    let binary = '';
    for (const byte of bytes) binary += String.fromCharCode(byte);
    const endpoint = scope === 'support'
      ? OPENAPI_V1_ENDPOINTS.staffMessageAttachments(accountId as string)
      : OPENAPI_V1_ENDPOINTS.messageAttachments;
    return httpRequest<{ id: string; scanStatus: string }>(endpoint, {
      method: 'POST',
      body: { mimeType: file.type, fileName: file.name, contentBase64: btoa(binary) },
    });
  },
  async downloadAttachment(id: string, scope: 'client' | 'support' = 'client'): Promise<Blob> {
    if (shouldUseMocks()) throw new Error('Le téléchargement réel est disponible avec l’API configurée.');
    return httpDownload(scope === 'support' ? OPENAPI_V1_ENDPOINTS.staffAttachments(id) : OPENAPI_V1_ENDPOINTS.messageAttachment(id));
  },
};

function messageKindForMime(mimeType = ''): 'IMAGE' | 'DOCUMENT' | 'VOICE' {
  if (mimeType.startsWith('image/')) return 'IMAGE';
  if (mimeType.startsWith('audio/')) return 'VOICE';
  return 'DOCUMENT';
}

export const notificationsApi = {
  list(): Promise<NotificationItem[]> {
    if (shouldUseMocks()) return mockHandlers.listNotifications();
    return httpRequest<unknown[]>(OPENAPI_V1_ENDPOINTS.notifications).then((items) => items.map(normalizeNotification));
  },
  markRead(id: string): Promise<NotificationItem[]> {
    if (shouldUseMocks()) return mockHandlers.markNotificationRead(id);
    return httpRequest<{ id: string; status: string }>(OPENAPI_V1_ENDPOINTS.notificationRead(id), {
      method: 'POST',
    }).then(() => notificationsApi.list());
  },
  markAllRead(): Promise<NotificationItem[]> {
    if (shouldUseMocks()) return mockHandlers.markAllNotificationsRead();
    return notificationsApi.list().then((items) => Promise.all(
      items.filter((item) => !item.read).map((item) => notificationsApi.markRead(item.id)),
    )).then(() => notificationsApi.list());
  },
};

export const warrantiesApi = {
  list(): Promise<WarrantyClaim[]> {
    if (shouldUseMocks()) return mockHandlers.listWarranties();
    return httpRequest<unknown[]>(OPENAPI_V1_ENDPOINTS.warranties).then((items) => items.map(normalizeWarranty));
  },
  create(payload: CreateWarrantyPayload): Promise<WarrantyClaim> {
    if (shouldUseMocks()) return mockHandlers.createWarranty(payload);
    return httpRequest<unknown>(OPENAPI_V1_ENDPOINTS.warranties, {
      method: 'POST',
      body: { serviceCaseId: payload.dossierId, title: 'Demande de garantie', description: payload.reason, evidenceRef: payload.evidenceRef },
    }).then(normalizeWarranty);
  },
  listResolutions(id: string): Promise<WarrantyResolution[]> {
    if (shouldUseMocks()) return Promise.resolve([]);
    return httpRequest<unknown[]>(OPENAPI_V1_ENDPOINTS.warrantyResolutions(id)).then((items) => items.map(normalizeWarrantyResolution));
  },
  decideResolution(id: string, resolutionId: string, decision: 'ACCEPT' | 'DECLINE'): Promise<WarrantyClaim> {
    if (shouldUseMocks()) return mockHandlers.resolveWarranty(id, decision === 'ACCEPT' ? 'APPROVED' : 'REJECTED', decision === 'ACCEPT' ? 'Résolution acceptée par le client.' : 'Résolution refusée par le client.');
    const endpoint = decision === 'ACCEPT'
      ? OPENAPI_V1_ENDPOINTS.warrantyResolutionAccept(id, resolutionId)
      : OPENAPI_V1_ENDPOINTS.warrantyResolutionDecline(id, resolutionId);
    return httpRequest(endpoint, { method: 'POST' }).then(() => httpRequest<unknown>(OPENAPI_V1_ENDPOINTS.warrantyById(id))).then(normalizeWarranty);
  },
  transition(id: string, toState: string, payload: { reason?: string; evidenceRef?: string } = {}): Promise<WarrantyClaim> {
    if (shouldUseMocks()) return mockHandlers.resolveWarranty(id, 'APPROVED', payload.reason ?? 'Dossier SAV mis à jour.');
    return httpRequest<unknown>(OPENAPI_V1_ENDPOINTS.staffWarrantyTransition(id), {
      method: 'POST',
      body: { toState, ...payload },
    }).then(normalizeWarranty);
  },
  createResolution(id: string, payload: { resolutionType: WarrantyResolution['resolutionType']; description: string }): Promise<WarrantyResolution> {
    if (shouldUseMocks()) return Promise.resolve({ id: `demo-resolution-${Date.now()}`, warrantyCaseId: id, revision: 1, resolutionType: payload.resolutionType, description: payload.description, status: 'OFFERED', createdBy: 'demo-staff', createdAt: new Date().toISOString() });
    return httpRequest<unknown>(OPENAPI_V1_ENDPOINTS.staffWarrantyResolutions(id), { method: 'POST', body: payload }).then(normalizeWarrantyResolution);
  },
  resolve(
    id: string,
    status: 'APPROVED' | 'RESOLVED' | 'REJECTED',
    note: string
  ): Promise<WarrantyClaim> {
    if (shouldUseMocks()) return mockHandlers.resolveWarranty(id, status, note);
    const resolutionType = 'REPAIR';
    return httpRequest<{ id: string }>(OPENAPI_V1_ENDPOINTS.staffWarrantyResolutions(id), {
      method: 'POST',
      body: { resolutionType, description: note },
    }).then(async (resolution) => {
      const endpoint = status === 'REJECTED'
        ? OPENAPI_V1_ENDPOINTS.warrantyResolutionDecline(id, resolution.id)
        : OPENAPI_V1_ENDPOINTS.warrantyResolutionAccept(id, resolution.id);
      await httpRequest(endpoint, { method: 'POST' });
      return httpRequest<unknown>(OPENAPI_V1_ENDPOINTS.warrantyById(id)).then(normalizeWarranty);
    });
  },
};

export const adminApi = {
  listAccounts(): Promise<StaffAccountRecord[]> {
    if (shouldUseMocks()) return adminApi.listClients().then((clients) => clients.map((client) => ({ id: client.id, kind: 'CLIENT' as const, displayName: client.fullName, email: client.email, phone: client.phone, status: client.accountStatus === 'active' ? 'ACTIVE' as const : client.accountStatus === 'suspended' ? 'SUSPENDED' as const : 'CLOSED' as const, roles: ['CLIENT'] })));
    return httpRequest<StaffAccountRecord[]>(OPENAPI_V1_ENDPOINTS.staffAccounts);
  },
  suspendAccount(id: string): Promise<{ id: string; status: 'SUSPENDED' }> {
    if (shouldUseMocks()) return Promise.resolve({ id, status: 'SUSPENDED' as const });
    return httpRequest<{ id: string; status: 'SUSPENDED' }>(OPENAPI_V1_ENDPOINTS.staffAccountSuspend(id), { method: 'POST' });
  },
  getOverview(): Promise<{
    metrics: OperationalMetrics;
    recentDossiers: DossierRecord[];
    outbox: OutboxRecord[];
  }> {
    if (shouldUseMocks()) return mockHandlers.getAdminOverview();
    return Promise.all([dossiersApi.list('admin'), notificationsApi.list(), adminApi.listOutbox(), operationsApi.getOverview()]).then(
      ([recentDossiers, notifications, outbox, operations]) => ({
        metrics: {
          openDossiers: operations.metrics.openRequests,
          awaitingQuoteAcceptance: operations.queue.filter((request) => request.state === 'AWAITING_QUOTE_ACCEPTANCE').length,
          inRepairCount: operations.metrics.activeVisits,
          pendingWarrantyClaims: 0,
          quarantinedAttachments: 0,
          failedOutboxCount: outbox.filter((item) => item.status === 'FAILED').length,
        },
        recentDossiers,
        outbox,
        unreadNotifications: notifications.filter((item) => !item.read),
      }),
    );
  },
  listClients(): Promise<ClientSummary[]> {
    if (shouldUseMocks()) return mockHandlers.listClients();
    return httpRequest<unknown[]>(OPENAPI_V1_ENDPOINTS.staffAccounts)
      .then((items) => items.filter((item) => (item as { kind?: string }).kind === 'CLIENT').map(normalizeClient));
  },
  listTechnicians(): Promise<TechnicianSummary[]> {
    if (shouldUseMocks()) return mockHandlers.listTechnicians();
    return httpRequest<unknown[]>(OPENAPI_V1_ENDPOINTS.staffAccounts)
      .then((items) => items.filter((item) => Array.isArray((item as { roles?: unknown[] }).roles) && ((item as { roles: unknown[] }).roles).includes('TECHNICIAN')).map(normalizeTechnician));
  },
  assignTechnician(dossierId: string, technicianId: string): Promise<DossierRecord> {
    if (shouldUseMocks()) return mockHandlers.assignTechnician(dossierId, technicianId);
    return httpRequest<unknown>(OPENAPI_V1_ENDPOINTS.serviceCaseAssign(dossierId), {
      method: 'POST',
      body: { technicianAccountId: technicianId },
    }).then(normalizeDossier);
  },
  listAttachments(): Promise<MessageAttachment[]> {
    if (shouldUseMocks()) return mockHandlers.listAttachments();
    return httpRequest<unknown[]>(OPENAPI_V1_ENDPOINTS.staffAttachmentsList).then((items) => items.map((item) => ({
      ...normalizeAttachment(item),
      senderName: String((item as { senderName?: string }).senderName ?? 'Conversation client'),
    })));
  },
  scanAttachment(id: string, scanStatus: 'SAFE' | 'REJECTED'): Promise<MessageAttachment> {
    if (shouldUseMocks()) return Promise.resolve({
      id, fileName: id, sizeBytes: 0, mimeType: 'application/octet-stream', scanStatus: scanStatus === 'SAFE' ? 'CLEAN' : 'BLOCKED', uploadedAt: new Date().toISOString(), senderName: 'Conversation client',
    });
    return httpRequest<{ id: string; scanStatus: string }>(OPENAPI_V1_ENDPOINTS.staffAttachmentScan(id), {
      method: 'POST', body: { scanStatus },
    }).then((result) => normalizeAttachment({ id: result.id, scanStatus: result.scanStatus, createdAt: new Date().toISOString(), mimeType: 'application/octet-stream', byteSize: 0 }));
  },
  listOutbox(): Promise<OutboxRecord[]> {
    if (shouldUseMocks()) return mockHandlers.listOutbox();
    return httpRequest<{ statuses: Record<string, number>; oldestPendingAt: string | null }>(OPENAPI_V1_ENDPOINTS.staffOutbox)
      .then((result) => Object.entries(result.statuses ?? {}).map(([status, attempts]) => ({
        id: `aggregate-${status}`,
        channel: 'IN_APP' as const,
        recipientLabel: 'Outbox MMC',
        template: status,
        status: status === 'FAILED' ? 'FAILED' as const : status === 'DELIVERED' ? 'DELIVERED' as const : status === 'DISPATCHED' ? 'DISPATCHED' as const : status === 'RETRYING' ? 'RETRYING' as const : 'QUEUED' as const,
        attempts,
        lastAttemptAt: result.oldestPendingAt ?? '',
      })));
  },
};

export const operationsApi = {
  getOverview(params?: { from?: string; to?: string }): Promise<OperationsOverview> {
    if (shouldUseMocks()) {
      return Promise.resolve({ generatedAt: new Date().toISOString(), window: { from: new Date(Date.now() - 7 * 86400000).toISOString(), to: new Date(Date.now() + 14 * 86400000).toISOString() }, metrics: { openRequests: 0, blockedRequests: 0, unassignedRequests: 0, scheduledAppointments: 0, activeVisits: 0 }, queue: [], blockedRequests: [], calendar: [], activeAssignments: [], technicians: [] });
    }
    const search = new URLSearchParams();
    if (params?.from) search.set('from', params.from);
    if (params?.to) search.set('to', params.to);
    const suffix = search.toString() ? `?${search.toString()}` : '';
    return httpRequest<OperationsOverview>(`${OPENAPI_V1_ENDPOINTS.staffOperationsOverview}${suffix}`);
  },
  qualifyRequest(id: string, state: string, reason?: string): Promise<unknown> {
    if (shouldUseMocks()) return Promise.resolve({});
    return httpRequest(OPENAPI_V1_ENDPOINTS.staffServiceRequestQualify(id), { method: 'POST', body: { state, reason } });
  },
  rejectRequest(id: string, reason: string): Promise<unknown> {
    if (shouldUseMocks()) return Promise.resolve({});
    return httpRequest(OPENAPI_V1_ENDPOINTS.staffServiceRequestReject(id), { method: 'POST', body: { reason } });
  },
  convertRequestToCase(id: string, deviceId: string): Promise<unknown> {
    if (shouldUseMocks()) return Promise.resolve({});
    return httpRequest(OPENAPI_V1_ENDPOINTS.staffServiceRequestConvert(id), { method: 'POST', body: { deviceId } });
  },
  confirmAppointment(id: string, reason?: string): Promise<unknown> {
    if (shouldUseMocks()) return Promise.resolve({});
    return httpRequest(OPENAPI_V1_ENDPOINTS.staffAppointmentConfirm(id), { method: 'POST', body: { reason } });
  },
  cancelAppointment(id: string, reason?: string): Promise<unknown> {
    if (shouldUseMocks()) return Promise.resolve({});
    return httpRequest(OPENAPI_V1_ENDPOINTS.staffAppointmentCancel(id), { method: 'POST', body: { reason } });
  },
  rescheduleAppointment(id: string, payload: { startsAt: string; endsAt: string; reason: string }): Promise<unknown> {
    if (shouldUseMocks()) return Promise.resolve({});
    return httpRequest(OPENAPI_V1_ENDPOINTS.staffAppointmentReschedule(id), { method: 'POST', body: payload });
  },
  assignTechnician(serviceRequestId: string, appointmentId: string, technicianAccountId: string): Promise<unknown> {
    if (shouldUseMocks()) return Promise.resolve({});
    return httpRequest(OPENAPI_V1_ENDPOINTS.staffFieldAssignments, { method: 'POST', body: { serviceRequestId, appointmentId, technicianAccountId } });
  },
  recordVisitEvent(assignmentId: string, eventType: string, report?: string): Promise<unknown> {
    if (shouldUseMocks()) return Promise.resolve({});
    return httpRequest(OPENAPI_V1_ENDPOINTS.staffFieldAssignmentEvents(assignmentId), { method: 'POST', body: { eventType, report } });
  },
  getAssignment(id: string): Promise<FieldAssignmentDetail> {
    if (shouldUseMocks()) return Promise.resolve({ id, serviceRequestId: '', appointmentId: '', technicianAccountId: '', state: 'ASSIGNED', assignedAt: new Date().toISOString(), startedAt: null, arrivedAt: null, completedAt: null, completionReport: null, location: null });
    return httpRequest<FieldAssignmentDetail>(OPENAPI_V1_ENDPOINTS.staffFieldAssignment(id));
  },
  listZones(): Promise<ServiceZoneRecord[]> {
    if (shouldUseMocks()) return Promise.resolve([]);
    return httpRequest<ServiceZoneRecord[]>(OPENAPI_V1_ENDPOINTS.staffServiceZones);
  },
  createZone(payload: Omit<ServiceZoneRecord, 'id' | 'active' | 'createdAt' | 'updatedAt'>): Promise<ServiceZoneRecord> {
    if (shouldUseMocks()) return Promise.resolve({ ...payload, id: `zone-${Date.now()}`, active: true, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() });
    return httpRequest<ServiceZoneRecord>(OPENAPI_V1_ENDPOINTS.staffServiceZones, { method: 'POST', body: payload });
  },
  updateZone(id: string, payload: Partial<Omit<ServiceZoneRecord, 'id' | 'createdAt' | 'updatedAt'>>): Promise<ServiceZoneRecord> {
    if (shouldUseMocks()) return Promise.resolve({ id, code: '', city: '', name: '', centerLatitude: 0, centerLongitude: 0, radiusMeters: 100, active: true, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(), ...payload });
    return httpRequest<ServiceZoneRecord>(OPENAPI_V1_ENDPOINTS.staffServiceZone(id), { method: 'PATCH', body: payload });
  },
  listAvailability(): Promise<TechnicianAvailabilityRecord[]> {
    if (shouldUseMocks()) return Promise.resolve([]);
    return httpRequest<TechnicianAvailabilityRecord[]>(OPENAPI_V1_ENDPOINTS.staffTechnicianAvailability);
  },
  createAvailability(payload: { technicianAccountId: string; startsAt: string; endsAt: string }): Promise<TechnicianAvailabilityRecord> {
    if (shouldUseMocks()) return Promise.resolve({ ...payload, id: `availability-${Date.now()}`, state: 'AVAILABLE', createdBy: 'demo', createdAt: new Date().toISOString() });
    return httpRequest<TechnicianAvailabilityRecord>(OPENAPI_V1_ENDPOINTS.staffTechnicianAvailability, { method: 'POST', body: payload });
  },
};
