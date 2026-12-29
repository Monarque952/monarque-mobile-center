import type { Currency, QuoteStatus } from '../../platform/database/schema.js';

export interface QuoteLineItem {
  label: string;
  amountMinor: string;
}

export interface QuoteView {
  id: string;
  serviceCaseId: string;
  serviceRequestId: string | null;
  serviceId: string | null;
  revision: number;
  currency: Currency;
  travelFeeMinor: string;
  totalMinor: string;
  lineItems: QuoteLineItem[];
  terms: string;
  status: QuoteStatus;
  expiresAt: Date;
  issuedAt: Date;
  acceptedAt: Date | null;
  decidedBy: string | null;
  createdBy: string;
}
