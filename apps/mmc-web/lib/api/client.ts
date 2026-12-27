import { shouldUseMocks } from './config';
import { httpRequest } from './http-client';
import { mockHandlers } from '@/lib/mocks/mock-adapter';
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
  type OutboxRecord,
  type PrivateThread,
  type ProfileUpdatePayload,
  type QuoteRevision,
  type SessionUser,
  type TechnicianSummary,
  type ThreadMessage,
  type UserRole,
  type WarrantyClaim,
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
    return httpRequest<SessionUser>(OPENAPI_V1_ENDPOINTS.authSession);
  },
  login(email: string, password: string, demoRole?: UserRole): Promise<SessionUser> {
    if (shouldUseMocks()) return mockHandlers.login(email, demoRole);
    void email;
    void password;
    throw new Error('La connexion est gérée par le fournisseur d’identité ; aucun endpoint de login n’est exposé par MMC API.');
  },
  logout(): Promise<void> {
    if (shouldUseMocks()) return Promise.resolve();
    return Promise.resolve();
  },
};

export const profileApi = {
  update(payload: ProfileUpdatePayload): Promise<SessionUser> {
    if (shouldUseMocks()) return mockHandlers.updateProfile(payload);
    return httpRequest<SessionUser>(OPENAPI_V1_ENDPOINTS.profile, {
      method: 'PATCH',
      body: payload,
    });
  },
  closeAccount(confirmationText: string): Promise<{ closed: true }> {
    if (shouldUseMocks()) return mockHandlers.closeAccount();
    void confirmationText;
    return httpRequest<{ closed: true }>(OPENAPI_V1_ENDPOINTS.account, {
      method: 'DELETE',
    });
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
    return httpRequest<DeviceRecord[]>(OPENAPI_V1_ENDPOINTS.devices);
  },
  create(payload: DevicePayload): Promise<DeviceRecord> {
    if (shouldUseMocks()) return mockHandlers.createDevice(payload);
    return httpRequest<DeviceRecord>(OPENAPI_V1_ENDPOINTS.devices, {
      method: 'POST',
      body: payload,
    });
  },
  update(id: string, payload: DevicePayload): Promise<DeviceRecord> {
    if (shouldUseMocks()) return mockHandlers.updateDevice(id, payload);
    return httpRequest<DeviceRecord>(OPENAPI_V1_ENDPOINTS.deviceById(id), {
      method: 'PATCH',
      body: payload,
    });
  },
  setArchived(id: string, archived: boolean): Promise<DeviceRecord> {
    if (shouldUseMocks()) return mockHandlers.archiveDevice(id, archived);
    return httpRequest<DeviceRecord>(OPENAPI_V1_ENDPOINTS.deviceById(id), {
      method: 'DELETE',
    });
  },
};

export const dossiersApi = {
  list(scope: 'client' | 'admin' = 'client'): Promise<DossierRecord[]> {
    if (shouldUseMocks()) return mockHandlers.listDossiers(scope);
    return httpRequest<DossierRecord[]>(
      OPENAPI_V1_ENDPOINTS.serviceCases
    );
  },
  getById(id: string): Promise<DossierRecord> {
    if (shouldUseMocks()) return mockHandlers.getDossier(id);
    return httpRequest<DossierRecord>(OPENAPI_V1_ENDPOINTS.serviceCaseById(id));
  },
  create(payload: CreateDossierPayload): Promise<DossierRecord> {
    if (shouldUseMocks()) return mockHandlers.createDossier(payload);
    return httpRequest<DossierRecord>(OPENAPI_V1_ENDPOINTS.serviceCases, {
      method: 'POST',
      body: payload,
    });
  },
  transition(
    dossierId: string,
    action: string,
    expectedRevision: number
  ): Promise<DossierRecord> {
    if (shouldUseMocks()) return mockHandlers.transitionDossier(dossierId, action, expectedRevision);
    return httpRequest<DossierRecord>(OPENAPI_V1_ENDPOINTS.serviceCaseTransition(dossierId), {
      method: 'POST',
      body: { action, expectedRevision },
    });
  },
  addDiagnostic(
    dossierId: string,
    summary: string,
    recommendedAction: string
  ): Promise<DossierRecord> {
    if (shouldUseMocks()) return mockHandlers.addDiagnosticRevision(dossierId, summary, recommendedAction);
    return httpRequest<DossierRecord>(OPENAPI_V1_ENDPOINTS.staffServiceCaseDiagnostics(dossierId), {
      method: 'POST',
      body: { summary, recommendedAction },
    });
  },
};

export const quotesApi = {
  list(): Promise<QuoteRevision[]> {
    if (shouldUseMocks()) return mockHandlers.listQuotes();
    return dossiersApi.list().then((dossiers) => dossiers.flatMap((dossier) => dossier.quotes));
  },
  decide(
    quoteId: string,
    decision: 'ACCEPT' | 'DECLINE',
    expectedRevision: number,
    note?: string
  ): Promise<QuoteRevision> {
    if (shouldUseMocks()) return mockHandlers.decideQuote(quoteId, decision, expectedRevision, note);
    return dossiersApi.list().then((dossiers) => {
      const quote = dossiers.flatMap((dossier) => dossier.quotes).find((item) => item.id === quoteId);
      if (!quote) throw new Error(`Devis introuvable: ${quoteId}`);
      const endpoint = decision === 'ACCEPT'
        ? OPENAPI_V1_ENDPOINTS.serviceCaseQuoteAccept(quote.dossierId, quoteId)
        : OPENAPI_V1_ENDPOINTS.serviceCaseQuoteDecline(quote.dossierId, quoteId);
      return httpRequest<QuoteRevision>(endpoint, {
        method: 'POST',
        body: { expectedRevision, note },
      });
    });
  },
};

export const messagesApi = {
  getThread(scope: 'client' | 'support' = 'client'): Promise<PrivateThread> {
    if (shouldUseMocks()) return mockHandlers.getThread(scope);
    const endpoint =
      scope === 'support'
        ? OPENAPI_V1_ENDPOINTS.staffMessagesThread('current')
        : OPENAPI_V1_ENDPOINTS.messagesThread;
    return httpRequest<PrivateThread>(endpoint);
  },
  send(
    body: string,
    idempotencyKey: string,
    attachmentName?: string,
    simulateFail = false
  ): Promise<ThreadMessage> {
    if (shouldUseMocks()) return mockHandlers.sendMessage(body, idempotencyKey, attachmentName, simulateFail);
    return httpRequest<ThreadMessage>(OPENAPI_V1_ENDPOINTS.messages, {
      method: 'POST',
      idempotencyKey,
      body: { body, attachmentName },
    });
  },
};

export const notificationsApi = {
  list(): Promise<NotificationItem[]> {
    if (shouldUseMocks()) return mockHandlers.listNotifications();
    return httpRequest<NotificationItem[]>(OPENAPI_V1_ENDPOINTS.notifications);
  },
  markRead(id: string): Promise<NotificationItem[]> {
    if (shouldUseMocks()) return mockHandlers.markNotificationRead(id);
    return httpRequest<NotificationItem[]>(OPENAPI_V1_ENDPOINTS.notificationRead(id), {
      method: 'POST',
    });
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
    return httpRequest<WarrantyClaim[]>(OPENAPI_V1_ENDPOINTS.warranties);
  },
  create(payload: CreateWarrantyPayload): Promise<WarrantyClaim> {
    if (shouldUseMocks()) return mockHandlers.createWarranty(payload);
    return httpRequest<WarrantyClaim>(OPENAPI_V1_ENDPOINTS.warranties, {
      method: 'POST',
      body: payload,
    });
  },
  resolve(
    id: string,
    status: 'APPROVED' | 'RESOLVED' | 'REJECTED',
    note: string
  ): Promise<WarrantyClaim> {
    if (shouldUseMocks()) return mockHandlers.resolveWarranty(id, status, note);
    void id;
    void status;
    void note;
    throw new Error('La résolution SAV réelle exige l’identifiant de résolution renvoyé par l’API.');
  },
};

export const adminApi = {
  getOverview(): Promise<{
    metrics: OperationalMetrics;
    recentDossiers: DossierRecord[];
    outbox: OutboxRecord[];
  }> {
    if (shouldUseMocks()) return mockHandlers.getAdminOverview();
    return Promise.all([dossiersApi.list('admin'), notificationsApi.list(), adminApi.listOutbox()]).then(
      ([recentDossiers, notifications, outbox]) => ({
        metrics: {
          openDossiers: recentDossiers.length,
          awaitingQuoteAcceptance: recentDossiers.filter((dossier) => dossier.status === 'AWAITING_QUOTE_ACCEPTANCE').length,
          inRepairCount: recentDossiers.filter((dossier) => dossier.status === 'IN_REPAIR').length,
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
    return httpRequest<ClientSummary[]>(OPENAPI_V1_ENDPOINTS.staffAccounts);
  },
  listTechnicians(): Promise<TechnicianSummary[]> {
    if (shouldUseMocks()) return mockHandlers.listTechnicians();
    return httpRequest<TechnicianSummary[]>(OPENAPI_V1_ENDPOINTS.staffAccounts);
  },
  assignTechnician(dossierId: string, technicianId: string): Promise<DossierRecord> {
    if (shouldUseMocks()) return mockHandlers.assignTechnician(dossierId, technicianId);
    return httpRequest<DossierRecord>(OPENAPI_V1_ENDPOINTS.serviceCaseAssign(dossierId), {
      method: 'POST',
      body: { technicianId },
    });
  },
  listAttachments(): Promise<MessageAttachment[]> {
    if (shouldUseMocks()) return mockHandlers.listAttachments();
    return Promise.resolve([]);
  },
  listOutbox(): Promise<OutboxRecord[]> {
    if (shouldUseMocks()) return mockHandlers.listOutbox();
    return httpRequest<OutboxRecord[]>(OPENAPI_V1_ENDPOINTS.staffOutbox);
  },
};
