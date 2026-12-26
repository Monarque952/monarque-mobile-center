import type { AccountKind, AccountStatus, Role } from '../../platform/database/schema.js';

export interface Actor {
  id: string;
  kind: AccountKind;
  status: AccountStatus;
  displayName: string;
  issuer: string;
  subject: string;
  roles: Role[];
}
