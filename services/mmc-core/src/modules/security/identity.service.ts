import { BadRequestException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { and, eq, gt, isNull, or } from 'drizzle-orm';
import { randomUUID } from 'node:crypto';
import { DatabaseService } from '../../platform/database/database.service.js';
import {
  accountDelegations,
  accountNotificationPreferences,
  accountKind,
  accountRoles,
  accountStatus,
  authSessions,
  identityAccounts,
  identitySubjects,
  roles,
  type AccountKind,
  type AccountStatus,
  type Role,
} from '../../platform/database/schema.js';
import type { Actor } from './security.types.js';

export interface IdentityLinkInput {
  kind: AccountKind;
  issuer: string;
  subject: string;
  displayName: string;
  email?: string;
  phone?: string;
  roles: Role[];
}

@Injectable()
export class IdentityService {
  constructor(@Inject(DatabaseService) private readonly database: DatabaseService) {}

  async resolveActor(issuer: string, subject: string): Promise<Actor | null> {
    const rows = await this.database.db
      .select({
        id: identityAccounts.id,
        kind: identityAccounts.kind,
        status: identityAccounts.status,
        displayName: identityAccounts.displayName,
        issuer: identitySubjects.issuer,
        subject: identitySubjects.subject,
      })
      .from(identitySubjects)
      .innerJoin(identityAccounts, eq(identityAccounts.id, identitySubjects.accountId))
      .where(and(eq(identitySubjects.issuer, issuer), eq(identitySubjects.subject, subject)))
      .limit(1);
    const row = rows[0];
    if (!row) return null;

    const roleRows = await this.database.db
      .select({ role: accountRoles.role })
      .from(accountRoles)
      .where(and(eq(accountRoles.accountId, row.id), isNull(accountRoles.revokedAt)));
    return {
      ...row,
      kind: this.assertValue(accountKind, row.kind, 'account kind'),
      status: this.assertValue(accountStatus, row.status, 'account status'),
      roles: roleRows.map((role) => this.assertValue(roles, role.role, 'role')),
    };
  }

  async resolveAccountActor(accountId: string): Promise<Actor | null> {
    const rows = await this.database.db
      .select({
        id: identityAccounts.id,
        kind: identityAccounts.kind,
        status: identityAccounts.status,
        displayName: identityAccounts.displayName,
      })
      .from(identityAccounts)
      .where(eq(identityAccounts.id, accountId))
      .limit(1);
    const row = rows[0];
    if (!row) return null;
    const roleRows = await this.database.db
      .select({ role: accountRoles.role })
      .from(accountRoles)
      .where(and(eq(accountRoles.accountId, row.id), isNull(accountRoles.revokedAt)));
    return {
      ...row,
      issuer: 'mmc-internal',
      subject: row.id,
      kind: this.assertValue(accountKind, row.kind, 'account kind'),
      status: this.assertValue(accountStatus, row.status, 'account status'),
      roles: roleRows.map((item) => this.assertValue(roles, item.role, 'role')),
    };
  }

  async getAccountByEmail(email: string): Promise<{ id: string; email: string | null; status: AccountStatus } | null> {
    const rows = await this.database.db
      .select({ id: identityAccounts.id, email: identityAccounts.email, status: identityAccounts.status })
      .from(identityAccounts)
      .where(eq(identityAccounts.email, email.toLowerCase()))
      .limit(1);
    const row = rows[0];
    return row ? { ...row, status: this.assertValue(accountStatus, row.status, 'account status') } : null;
  }

  async getAccount(accountId: string): Promise<{ id: string; kind: AccountKind; status: AccountStatus; displayName: string; email: string | null; phone: string | null; city: string | null; address: string | null; createdAt: Date } | null> {
    const rows = await this.database.db
      .select({ id: identityAccounts.id, kind: identityAccounts.kind, status: identityAccounts.status, displayName: identityAccounts.displayName, email: identityAccounts.email, phone: identityAccounts.phone, city: identityAccounts.city, address: identityAccounts.address, createdAt: identityAccounts.createdAt })
      .from(identityAccounts)
      .where(eq(identityAccounts.id, accountId))
      .limit(1);
    const row = rows[0];
    return row ? { ...row, kind: this.assertValue(accountKind, row.kind, 'account kind'), status: this.assertValue(accountStatus, row.status, 'account status') } : null;
  }

  async listAccounts() {
    const rows = await this.database.db.select({ id: identityAccounts.id, kind: identityAccounts.kind, status: identityAccounts.status, displayName: identityAccounts.displayName, email: identityAccounts.email, phone: identityAccounts.phone }).from(identityAccounts);
    return Promise.all(rows.map(async (row) => {
      const roleRows = await this.database.db
        .select({ role: accountRoles.role })
        .from(accountRoles)
        .where(and(eq(accountRoles.accountId, row.id), isNull(accountRoles.revokedAt)));
      return {
        ...row,
        kind: this.assertValue(accountKind, row.kind, 'account kind'),
        status: this.assertValue(accountStatus, row.status, 'account status'),
        roles: roleRows.map((item) => this.assertValue(roles, item.role, 'role')),
      };
    }));
  }

  async updateAccount(accountId: string, input: { displayName?: string; email?: string; phone?: string; city?: string; address?: string }) {
    if (!input.displayName && !input.email && !input.phone && !input.city && !input.address) throw new BadRequestException('At least one profile field is required');
    const result = await this.database.db.update(identityAccounts).set({ ...input, updatedAt: new Date() }).where(eq(identityAccounts.id, accountId)).returning({ id: identityAccounts.id, displayName: identityAccounts.displayName, email: identityAccounts.email, phone: identityAccounts.phone });
    if (result.length === 0) throw new NotFoundException('Account not found');
    return result[0];
  }

  async closeAccount(accountId: string): Promise<{ id: string; status: AccountStatus }> {
    const result = await this.database.db
      .update(identityAccounts)
      .set({ status: 'CLOSED', displayName: 'Deleted account', email: null, phone: null, updatedAt: new Date() })
      .where(eq(identityAccounts.id, accountId))
      .returning({ id: identityAccounts.id, status: identityAccounts.status });
    const closed = result.at(0);
    if (!closed) throw new NotFoundException('Account not found');
    return { id: closed.id, status: this.assertValue(accountStatus, closed.status, 'account status') };
  }

  async getNotificationPreferences(accountId: string) {
    const rows = await this.database.db.select().from(accountNotificationPreferences).where(eq(accountNotificationPreferences.accountId, accountId)).limit(1);
    if (rows[0]) return rows[0];
    const created = await this.database.db.insert(accountNotificationPreferences).values({ accountId }).returning();
    return created[0];
  }

  async updateNotificationPreferences(accountId: string, input: { inAppEnabled?: boolean; emailEnabled?: boolean; whatsappEnabled?: boolean }) {
    await this.getNotificationPreferences(accountId);
    const updated = await this.database.db.update(accountNotificationPreferences).set({ ...input, updatedAt: new Date() }).where(eq(accountNotificationPreferences.accountId, accountId)).returning();
    return updated[0];
  }

  async listSessions(accountId: string) {
    return this.database.db.select({ id: authSessions.id, createdAt: authSessions.createdAt, lastSeenAt: authSessions.lastSeenAt, expiresAt: authSessions.expiresAt, revokedAt: authSessions.revokedAt })
      .from(authSessions).where(and(eq(authSessions.accountId, accountId), isNull(authSessions.revokedAt), gt(authSessions.expiresAt, new Date()))).orderBy(authSessions.lastSeenAt);
  }

  async revokeSession(accountId: string, sessionId: string) {
    const result = await this.database.db.update(authSessions).set({ revokedAt: new Date() }).where(and(eq(authSessions.id, sessionId), eq(authSessions.accountId, accountId), isNull(authSessions.revokedAt)));
    if (result.rowCount !== 1) throw new NotFoundException('Session not found');
    return { id: sessionId, revoked: true };
  }

  async createIdentityLink(input: IdentityLinkInput): Promise<{ id: string }> {
    const id = randomUUID();
    await this.database.db.transaction(async (transaction) => {
      await transaction.insert(identityAccounts).values({
        id,
        kind: input.kind,
        status: 'ACTIVE',
        displayName: input.displayName,
        email: input.email,
        phone: input.phone,
      });
      await transaction.insert(identitySubjects).values({ issuer: input.issuer, subject: input.subject, accountId: id });
      if (input.roles.length > 0) await transaction.insert(accountRoles).values(input.roles.map((role) => ({ accountId: id, role })));
    });
    return { id };
  }

  async bootstrapSuperAdmin(input: Omit<IdentityLinkInput, 'kind' | 'roles'>): Promise<{ id: string }> {
    const existing = await this.database.db
      .select({ id: accountRoles.accountId })
      .from(accountRoles)
      .where(and(eq(accountRoles.role, 'SUPER_ADMIN'), isNull(accountRoles.revokedAt)))
      .limit(1);
    if (existing[0]) throw new Error('A SUPER_ADMIN already exists; bootstrap is refused');
    return this.createIdentityLink({ ...input, kind: 'STAFF', roles: ['SUPER_ADMIN'] });
  }

  async grantRole(accountId: string, role: Role, grantedBy: string): Promise<void> {
    if (!(await this.getAccount(accountId))) throw new NotFoundException('Account not found');
    await this.database.db.insert(accountRoles).values({ accountId, role, grantedBy }).onConflictDoNothing();
  }

  async revokeRole(accountId: string, role: Role): Promise<void> {
    const result = await this.database.db.update(accountRoles).set({ revokedAt: new Date() }).where(and(eq(accountRoles.accountId, accountId), eq(accountRoles.role, role), isNull(accountRoles.revokedAt)));
    if (result.rowCount === 0) throw new NotFoundException('Active role not found');
  }

  async suspendAccount(accountId: string): Promise<void> {
    const result = await this.database.db.update(identityAccounts).set({ status: 'SUSPENDED', updatedAt: new Date() }).where(eq(identityAccounts.id, accountId));
    if (result.rowCount === 0) throw new NotFoundException('Account not found');
  }

  async hasDelegation(granteeAccountId: string, permission: string, resourceType: string, resourceId: string): Promise<boolean> {
    const now = new Date();
    const rows = await this.database.db
      .select({ id: accountDelegations.id })
      .from(accountDelegations)
      .where(and(
        eq(accountDelegations.granteeAccountId, granteeAccountId),
        eq(accountDelegations.permission, permission),
        eq(accountDelegations.resourceType, resourceType),
        eq(accountDelegations.resourceId, resourceId),
        isNull(accountDelegations.revokedAt),
        or(isNull(accountDelegations.expiresAt), gt(accountDelegations.expiresAt, now)),
      ))
      .limit(1);
    return Boolean(rows[0]);
  }

  private assertValue<const T extends readonly string[]>(values: T, value: string, label: string): T[number] {
    if ((values as readonly string[]).includes(value)) return value as T[number];
    throw new Error(`Invalid ${label} stored in database`);
  }
}
