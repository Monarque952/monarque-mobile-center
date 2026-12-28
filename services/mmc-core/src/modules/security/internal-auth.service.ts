import { ConflictException, ForbiddenException, HttpException, HttpStatus, Inject, Injectable, UnauthorizedException, forwardRef } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { and, eq, gt, isNull } from 'drizzle-orm';
import { createHash, randomBytes, randomInt, randomUUID, scrypt as nodeScrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { DatabaseService, type MmcTransaction } from '../../platform/database/database.service.js';
import { accountRoles, authActionTokens, authSessions, identityAccounts, identityCredentials, type AuthActionPurpose } from '../../platform/database/schema.js';
import { OutboxService } from '../outbox/outbox.service.js';
import { IdentityService } from './identity.service.js';
import type { Actor } from './security.types.js';

const scrypt = promisify(nodeScrypt) as unknown as (password: string | Buffer, salt: string | Buffer, keylen: number, options: { N: number; r: number; p: number; maxmem: number }) => Promise<Buffer>;
const SESSION_COOKIE = 'mmc_session';
const SESSION_TTL_MS = 1000 * 60 * 60 * 12;
const LOCK_MS = 1000 * 60 * 15;
const EMAIL_VERIFICATION_TTL_MS = 1000 * 60 * 60 * 24;
const PASSWORD_RESET_TTL_MS = 1000 * 60 * 30;

export interface RegisterInput { displayName: string; email: string; password: string; phone?: string; }
export interface LoginResult { actor: Actor; token: string; expiresAt: Date; }

@Injectable()
export class InternalAuthService {
  constructor(
    @Inject(DatabaseService) private readonly database: DatabaseService,
    @Inject(IdentityService) private readonly identity: IdentityService,
    @Inject(ConfigService) private readonly config: ConfigService,
    @Inject(forwardRef(() => OutboxService)) private readonly outbox: OutboxService,
  ) {}

  async register(input: RegisterInput): Promise<{ id: string; displayName: string; email: string; emailVerificationRequired: true }> {
    const email = input.email.trim().toLowerCase();
    const existing = await this.identity.getAccountByEmail(email);
    if (existing) throw new ConflictException('An account already exists for this email');
    const id = randomUUID();
    const hash = await this.hashPassword(input.password);
    const verification = this.createActionToken();
    const expiresAt = new Date(Date.now() + EMAIL_VERIFICATION_TTL_MS);
    await this.database.db.transaction(async (transaction) => {
      await transaction.insert(identityAccounts).values({ id, kind: 'CLIENT', status: 'ACTIVE', displayName: input.displayName.trim(), email, phone: input.phone?.trim() });
      await transaction.insert(identityCredentials).values({ accountId: id, passwordHash: hash });
      await transaction.insert(accountRoles).values({ accountId: id, role: 'CLIENT' });
      await this.issueActionToken(transaction, {
        accountId: id,
        email,
        purpose: 'EMAIL_VERIFICATION',
        token: verification.token,
        tokenHash: verification.tokenHash,
        expiresAt,
      });
    });
    return { id, displayName: input.displayName.trim(), email, emailVerificationRequired: true };
  }

  async bootstrapInternalSuperAdmin(input: { displayName: string; email: string; password: string }): Promise<{ id: string }> {
    const existing = await this.database.db
      .select({ accountId: accountRoles.accountId })
      .from(accountRoles)
      .where(and(eq(accountRoles.role, 'SUPER_ADMIN'), isNull(accountRoles.revokedAt)))
      .limit(1);
    if (existing[0]) throw new ConflictException('A SUPER_ADMIN already exists; bootstrap is refused');

    const email = input.email.trim().toLowerCase();
    const id = randomUUID();
    const now = new Date();
    const passwordHash = await this.hashPassword(input.password);
    await this.database.db.transaction(async (transaction) => {
      await transaction.insert(identityAccounts).values({ id, kind: 'STAFF', status: 'ACTIVE', displayName: input.displayName.trim(), email });
      await transaction.insert(identityCredentials).values({ accountId: id, passwordHash, emailVerifiedAt: now, passwordChangedAt: now });
      await transaction.insert(accountRoles).values({ accountId: id, role: 'SUPER_ADMIN' });
    });
    return { id };
  }

  async login(emailInput: string, password: string): Promise<LoginResult> {
    const email = emailInput.trim().toLowerCase();
    const account = await this.identity.getAccountByEmail(email);
    if (!account) throw new UnauthorizedException('Invalid email or password');
    const credentials = await this.database.db.select().from(identityCredentials).where(eq(identityCredentials.accountId, account.id)).limit(1);
    const credential = credentials[0];
    if (!credential) throw new UnauthorizedException('Invalid email or password');
    if (!credential.emailVerifiedAt) throw new ForbiddenException('Email verification required');
    const now = new Date();
    if (credential.lockedUntil && credential.lockedUntil > now) throw new HttpException('Too many failed login attempts', HttpStatus.TOO_MANY_REQUESTS);
    if (account.status !== 'ACTIVE') throw new UnauthorizedException('Account is not active');
    const valid = await this.verifyPassword(password, credential.passwordHash);
    if (!valid) {
      const failures = credential.failedLoginCount + 1;
      await this.database.db.update(identityCredentials).set({
        failedLoginCount: failures >= 5 ? 0 : failures,
        lockedUntil: failures >= 5 ? new Date(Date.now() + LOCK_MS) : null,
        updatedAt: now,
      }).where(eq(identityCredentials.accountId, account.id));
      throw new UnauthorizedException('Invalid email or password');
    }
    await this.database.db.update(identityCredentials).set({ failedLoginCount: 0, lockedUntil: null, updatedAt: now }).where(eq(identityCredentials.accountId, account.id));
    const actor = await this.identity.resolveAccountActor(account.id);
    if (!actor) throw new UnauthorizedException('Account is not available');
    const token = randomBytes(32).toString('base64url');
    const expiresAt = new Date(Date.now() + SESSION_TTL_MS);
    await this.database.db.insert(authSessions).values({ id: randomUUID(), accountId: account.id, tokenHash: this.hashToken(token), expiresAt });
    return { actor, token, expiresAt };
  }

  async requestEmailVerification(emailInput: string): Promise<{ requested: true }> {
    const email = emailInput.trim().toLowerCase();
    const account = await this.identity.getAccountByEmail(email);
    if (!account || account.status !== 'ACTIVE') return { requested: true };
    const credentials = await this.database.db.select({ emailVerifiedAt: identityCredentials.emailVerifiedAt }).from(identityCredentials).where(eq(identityCredentials.accountId, account.id)).limit(1);
    if (credentials[0]?.emailVerifiedAt) return { requested: true };
    const action = this.createActionToken();
    await this.database.db.transaction((transaction) => this.issueActionToken(transaction, {
      accountId: account.id,
      email,
      purpose: 'EMAIL_VERIFICATION',
      token: action.token,
      tokenHash: action.tokenHash,
      expiresAt: new Date(Date.now() + EMAIL_VERIFICATION_TTL_MS),
    }));
    return { requested: true };
  }

  async confirmEmailVerification(token: string): Promise<{ verified: true }> {
    const action = await this.findActionToken(token, 'EMAIL_VERIFICATION');
    const now = new Date();
    await this.database.db.transaction(async (transaction) => {
      const consumed = await transaction.update(authActionTokens).set({ consumedAt: now }).where(and(eq(authActionTokens.id, action.id), isNull(authActionTokens.consumedAt), gt(authActionTokens.expiresAt, now)));
      if (consumed.rowCount !== 1) throw new UnauthorizedException('Invalid or expired email verification token');
      const updated = await transaction.update(identityCredentials).set({ emailVerifiedAt: now, updatedAt: now }).where(eq(identityCredentials.accountId, action.accountId));
      if (updated.rowCount !== 1) throw new UnauthorizedException('Account credentials not found');
    });
    return { verified: true };
  }

  async requestPasswordReset(emailInput: string): Promise<{ requested: true }> {
    const email = emailInput.trim().toLowerCase();
    const account = await this.identity.getAccountByEmail(email);
    if (!account || account.status !== 'ACTIVE') return { requested: true };
    const action = this.createActionToken();
    await this.database.db.transaction((transaction) => this.issueActionToken(transaction, {
      accountId: account.id,
      email,
      purpose: 'PASSWORD_RESET',
      token: action.token,
      tokenHash: action.tokenHash,
      expiresAt: new Date(Date.now() + PASSWORD_RESET_TTL_MS),
    }));
    return { requested: true };
  }

  async confirmPasswordReset(token: string, password: string): Promise<{ reset: true }> {
    const hash = await this.hashPassword(password);
    const action = await this.findActionToken(token, 'PASSWORD_RESET');
    const now = new Date();
    await this.database.db.transaction(async (transaction) => {
      const consumed = await transaction.update(authActionTokens).set({ consumedAt: now }).where(and(eq(authActionTokens.id, action.id), isNull(authActionTokens.consumedAt), gt(authActionTokens.expiresAt, now)));
      if (consumed.rowCount !== 1) throw new UnauthorizedException('Invalid or expired password reset token');
      const updated = await transaction.update(identityCredentials).set({ passwordHash: hash, failedLoginCount: 0, lockedUntil: null, passwordChangedAt: now, updatedAt: now }).where(eq(identityCredentials.accountId, action.accountId));
      if (updated.rowCount !== 1) throw new UnauthorizedException('Account credentials not found');
      await transaction.update(authSessions).set({ revokedAt: now }).where(and(eq(authSessions.accountId, action.accountId), isNull(authSessions.revokedAt)));
    });
    return { reset: true };
  }

  async resolveSession(token: string): Promise<Actor | null> {
    if (!token) return null;
    const rows = await this.database.db.select({ session: authSessions, account: identityAccounts })
      .from(authSessions)
      .innerJoin(identityAccounts, eq(identityAccounts.id, authSessions.accountId))
      .where(and(eq(authSessions.tokenHash, this.hashToken(token)), isNull(authSessions.revokedAt), gt(authSessions.expiresAt, new Date())))
      .limit(1);
    const row = rows[0];
    if (!row || row.account.status !== 'ACTIVE') return null;
    await this.database.db.update(authSessions).set({ lastSeenAt: new Date() }).where(eq(authSessions.id, row.session.id));
    return this.identity.resolveAccountActor(row.account.id);
  }

  async revokeSession(token: string): Promise<void> {
    if (!token) return;
    await this.database.db.update(authSessions).set({ revokedAt: new Date() }).where(eq(authSessions.tokenHash, this.hashToken(token)));
  }

  cookieHeader(token: string, expiresAt: Date): string {
    const secure = this.config.get<string>('NODE_ENV') === 'production' ? '; Secure' : '';
    return `${SESSION_COOKIE}=${token}; Max-Age=${Math.floor((expiresAt.getTime() - Date.now()) / 1000)}; Path=/; HttpOnly; SameSite=Lax${secure}`;
  }

  clearCookieHeader(): string {
    return `${SESSION_COOKIE}=; Max-Age=0; Path=/; HttpOnly; SameSite=Lax`;
  }

  static cookieName(): string { return SESSION_COOKIE; }

  private createActionToken(): { token: string; tokenHash: string } {
    const token = randomBytes(32).toString('base64url');
    return { token, tokenHash: this.hashToken(token) };
  }

  private async findActionToken(token: string, purpose: AuthActionPurpose) {
    const rows = await this.database.db.select().from(authActionTokens).where(and(eq(authActionTokens.tokenHash, this.hashToken(token)), eq(authActionTokens.purpose, purpose), isNull(authActionTokens.consumedAt), gt(authActionTokens.expiresAt, new Date()))).limit(1);
    const action = rows[0];
    if (!action) throw new UnauthorizedException('Invalid or expired action token');
    return action;
  }

  private async issueActionToken(transaction: MmcTransaction, input: { accountId: string; email: string; purpose: AuthActionPurpose; token: string; tokenHash: string; expiresAt: Date }): Promise<void> {
    await transaction.update(authActionTokens).set({ consumedAt: new Date() }).where(and(eq(authActionTokens.accountId, input.accountId), eq(authActionTokens.purpose, input.purpose), isNull(authActionTokens.consumedAt)));
    await transaction.insert(authActionTokens).values({ id: randomUUID(), accountId: input.accountId, purpose: input.purpose, tokenHash: input.tokenHash, expiresAt: input.expiresAt });
    const isVerification = input.purpose === 'EMAIL_VERIFICATION';
    const appUrl = this.config.get<string>('MMC_PUBLIC_APP_URL') ?? 'http://localhost:3000';
    const path = isVerification ? '/verify-email' : '/reset-password';
    const subject = isVerification ? 'Confirmez votre adresse email MMC' : 'Réinitialisez votre mot de passe MMC';
    const instruction = isVerification ? 'Confirmez votre adresse email' : 'Réinitialisez votre mot de passe';
    await this.outbox.enqueueInTransaction(transaction, {
      eventType: isVerification ? 'AUTH_EMAIL_VERIFICATION_REQUESTED' : 'AUTH_PASSWORD_RESET_REQUESTED',
      aggregateType: 'identity_account',
      aggregateId: input.accountId,
      aggregateVersion: randomInt(1, 2_147_483_647),
      payload: {
        recipientAccountId: input.accountId,
        templateKey: isVerification ? 'auth_email_verification' : 'auth_password_reset',
        deliveryChannels: ['EMAIL'],
        emailSubject: subject,
        emailBody: `${instruction} : ${appUrl}${path}?token=${encodeURIComponent(input.token)}\nCe lien expire le ${input.expiresAt.toISOString()}.`,
        metadata: { email: input.email, expiresAt: input.expiresAt.toISOString() },
      },
    });
  }

  private async hashPassword(password: string): Promise<string> {
    if (password.length < 12) throw new ConflictException('Password must contain at least 12 characters');
    const salt = randomBytes(16);
    const derived = await scrypt(password, salt, 64, { N: 32768, r: 8, p: 1, maxmem: 64 * 1024 * 1024 });
    return `scrypt$32768$8$1$${salt.toString('base64url')}$${derived.toString('base64url')}`;
  }

  private async verifyPassword(password: string, encoded: string): Promise<boolean> {
    const [algorithm, n, r, p, saltText, digestText] = encoded.split('$');
    if (algorithm !== 'scrypt' || !n || !r || !p || !saltText || !digestText) return false;
    const expected = Buffer.from(digestText, 'base64url');
    const actual = await scrypt(password, Buffer.from(saltText, 'base64url'), expected.length, { N: Number(n), r: Number(r), p: Number(p), maxmem: 64 * 1024 * 1024 });
    return actual.length === expected.length && timingSafeEqual(actual, expected);
  }

  private hashToken(token: string): string { return createHash('sha256').update(token).digest('hex'); }
}
