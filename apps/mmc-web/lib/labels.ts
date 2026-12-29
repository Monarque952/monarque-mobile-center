import type {
  AttachmentScanStatus,
  DemoScenario,
  DossierStatus,
  OutboxRecord,
  QuoteStatus,
  ServiceType,
  UserRole,
  WarrantyStatus,
} from '@/lib/types/openapi-v1';

export type StatusTone = 'neutral' | 'brand' | 'cyan' | 'success' | 'warning' | 'danger';

export const DOSSIER_STATUS_META: Record<
  DossierStatus,
  { label: string; tone: StatusTone }
> = {
  DRAFT_DEPOSIT: { label: 'Dépôt enregistré', tone: 'neutral' },
  AWAITING_RECEPTION: { label: 'En attente de réception', tone: 'warning' },
  RECEIVED: { label: 'Réceptionné', tone: 'cyan' },
  DIAGNOSING: { label: 'Diagnostic en cours', tone: 'brand' },
  AWAITING_QUOTE_ACCEPTANCE: { label: 'En attente de devis', tone: 'warning' },
  IN_REPAIR: { label: 'Réparation en cours', tone: 'brand' },
  READY_FOR_PICKUP: { label: 'Prêt pour retrait', tone: 'success' },
  DELIVERED: { label: 'Restitué', tone: 'success' },
  CANCELLED: { label: 'Annulé', tone: 'danger' },
};

export const SERVICE_TYPE_LABELS: Record<ServiceType, string> = {
  REPAIR_HARDWARE: 'Réparation matérielle',
  DIAGNOSTIC: 'Diagnostic complet',
  SYSTEM_UPDATE: 'Mise à jour système',
  AUTHORIZED_UNLOCK: 'Déblocage légalement autorisé',
};

export const CLIENT_NEXT_ACTION_LABELS: Record<string, string> = {
  WAIT_FOR_MMC: 'Attendre le prochain retour de MMC',
  BRING_DEVICE_TO_MMC: 'Déposer l’appareil auprès de MMC',
  WAIT_FOR_DIAGNOSIS: 'Attendre la publication du diagnostic',
  DECIDE_QUOTE: 'Consulter et décider le devis',
  CONTACT_SUPPORT: 'Contacter l’équipe MMC',
  ARRANGE_RETURN: 'Organiser la restitution avec MMC',
  REVIEW_SERVICE: 'Donner votre avis sur le service',
  CONTACT_SUPPORT_IF_NEEDED: 'Contacter le support si nécessaire',
};

export const QUOTE_STATUS_META: Record<
  QuoteStatus,
  { label: string; tone: StatusTone }
> = {
  PROPOSED: { label: 'En attente de décision', tone: 'warning' },
  ACCEPTED: { label: 'Accepté', tone: 'success' },
  DECLINED: { label: 'Refusé', tone: 'danger' },
  EXPIRED: { label: 'Expiré', tone: 'neutral' },
  SUPERSEDED: { label: 'Remplacé', tone: 'neutral' },
};

export const SCAN_STATUS_META: Record<
  AttachmentScanStatus,
  { label: string; tone: StatusTone }
> = {
  PENDING_SCAN: { label: 'Analyse en attente', tone: 'warning' },
  QUARANTINED: { label: 'En quarantaine', tone: 'warning' },
  CLEAN: { label: 'Vérifié sain', tone: 'cyan' },
  BLOCKED: { label: 'Bloqué', tone: 'danger' },
};

export const WARRANTY_STATUS_META: Record<
  WarrantyStatus,
  { label: string; tone: StatusTone }
> = {
  SUBMITTED: { label: 'Demande transmise', tone: 'neutral' },
  UNDER_REVIEW: { label: 'Examen d’éligibilité', tone: 'brand' },
  APPROVED: { label: 'Prise en charge validée', tone: 'cyan' },
  IN_RESOLUTION: { label: 'En résolution', tone: 'brand' },
  RESOLVED: { label: 'Résolue', tone: 'success' },
  REJECTED: { label: 'Refusée', tone: 'danger' },
};

export const OUTBOX_STATUS_META: Record<
  OutboxRecord['status'],
  { label: string; tone: StatusTone }
> = {
  QUEUED: { label: 'En file d’attente', tone: 'neutral' },
  DISPATCHED: { label: 'Distribué', tone: 'success' },
  DELIVERED: { label: 'Livré', tone: 'success' },
  RETRYING: { label: 'Nouvelle tentative', tone: 'warning' },
  FAILED: { label: 'Échec', tone: 'danger' },
};

export const ROLE_LABELS: Record<UserRole, string> = {
  client: 'Client',
  technician: 'Technicien',
  support: 'Support / SAV',
  admin: 'Administrateur',
};

export const DEMO_SCENARIOS: Array<{
  id: DemoScenario;
  label: string;
  description: string;
}> = [
  { id: 'nominal', label: 'Nominal', description: 'Données fictives complètes et fonctionnelles.' },
  { id: 'loading', label: 'Chargement initial', description: 'Maintient les skeletons de chargement.' },
  { id: 'slow_retry', label: 'Connexion lente / Retry', description: 'Simule un délai réseau dépassé avec relance.' },
  { id: 'empty', label: 'Aucune donnée', description: 'Affiche les états vides propres.' },
  { id: '401', label: '401 Non authentifié', description: 'Session expirée ou invalide.' },
  { id: '403', label: '403 Non autorisé', description: 'Accès refusé par le serveur.' },
  { id: '404', label: '404 Introuvable', description: 'Ressource absente ou retirée.' },
  { id: '409', label: '409 Conflit révision', description: 'Proposition de rechargement.' },
  { id: '422', label: '422 Validation', description: 'Erreurs métier renvoyées par l’API.' },
  { id: '500', label: '500 Erreur serveur', description: 'Indisponibilité temporaire avec retry.' },
  { id: 'suspended', label: 'Compte suspendu', description: 'Blocage temporaire du compte.' },
  { id: 'closed', label: 'Compte clôturé', description: 'Accès fermé définitivement.' },
];

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} o`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} Ko`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} Mo`;
}
