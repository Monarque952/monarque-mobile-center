import type { OwnershipProofStatus, ServiceCaseState, ServiceCaseType } from '../../platform/database/schema.js';

export interface ServiceCaseTimelineEntry {
  id: string;
  fromState: ServiceCaseState | null;
  toState: ServiceCaseState;
  actorAccountId: string;
  reason: string | null;
  evidenceRef: string | null;
  correlationId: string | null;
  createdAt: Date;
}

export interface ServiceCaseView {
  id: string;
  customerAccountId: string;
  deviceId: string;
  deviceBrand: string | null;
  deviceModel: string | null;
  deviceStorage: string | null;
  deviceColor: string | null;
  deviceImei: string | null;
  devicePurchaseYear: number | null;
  caseType: ServiceCaseType;
  state: ServiceCaseState;
  title: string;
  problemDescription: string;
  ownershipProofStatus: OwnershipProofStatus;
  assignedTechnicianId: string | null;
  createdAt: Date;
  updatedAt: Date;
  closedAt: Date | null;
  allowedNextStates: ServiceCaseState[];
  clientStatus: {
    code: string;
    label: string;
    nextAction: string;
  };
  timeline: ServiceCaseTimelineEntry[];
}
