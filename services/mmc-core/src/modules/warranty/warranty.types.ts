import type { WarrantyCaseState, WarrantyEligibilityStatus, WarrantyResolutionStatus, WarrantyResolutionType } from '../../platform/database/schema.js';

export interface WarrantyCaseView {
  id: string;
  clientAccountId: string;
  serviceCaseId: string | null;
  externalOrderId: string | null;
  title: string;
  description: string;
  status: WarrantyCaseState;
  revision: number;
  eligibilityStatus: WarrantyEligibilityStatus;
  assignedAgentId: string | null;
  createdAt: Date;
  updatedAt: Date;
  closedAt: Date | null;
}

export interface ResolutionView {
  id: string;
  warrantyCaseId: string;
  revision: number;
  resolutionType: WarrantyResolutionType;
  description: string;
  status: WarrantyResolutionStatus;
  createdBy: string;
  decidedBy: string | null;
  createdAt: Date;
  decidedAt: Date | null;
}
