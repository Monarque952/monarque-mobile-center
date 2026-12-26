import type { OwnershipProofStatus, ServiceCaseState, ServiceCaseType } from '../../platform/database/schema.js';

export interface ServiceCaseView {
  id: string;
  customerAccountId: string;
  deviceId: string;
  caseType: ServiceCaseType;
  state: ServiceCaseState;
  title: string;
  problemDescription: string;
  ownershipProofStatus: OwnershipProofStatus;
  assignedTechnicianId: string | null;
  createdAt: Date;
  updatedAt: Date;
  closedAt: Date | null;
}
