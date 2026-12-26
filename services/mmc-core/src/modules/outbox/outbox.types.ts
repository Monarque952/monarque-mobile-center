import type { OutboxStatus } from '../../platform/database/schema.js';

export interface OutboxEventInput {
  eventType: string;
  aggregateType: string;
  aggregateId: string;
  aggregateVersion: number;
  payload: Record<string, unknown>;
  correlationId?: string;
}

export interface ClaimedOutboxEvent {
  id: string;
  eventType: string;
  aggregateType: string;
  aggregateId: string;
  aggregateVersion: number;
  payload: Record<string, unknown>;
  status: OutboxStatus;
  attempts: number;
  correlationId: string | null;
}
