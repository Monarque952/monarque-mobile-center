import { ForbiddenException, Inject, Injectable } from '@nestjs/common';
import { IdentityService } from './identity.service.js';
import type { Actor } from './security.types.js';
import type { Role } from '../../platform/database/schema.js';

const rolePermissions: Record<Role, string[]> = {
  CLIENT: ['profile:read:self'],
  SUPER_ADMIN: ['profile:read:any', 'identity:manage', 'account:suspend', 'role:grant'],
  ADMIN: ['profile:read:any', 'identity:manage', 'account:suspend', 'role:grant'],
  SUPPORT: ['profile:read:any', 'operations:read'],
  SALES: ['profile:read:any', 'operations:read'],
  TECHNICIAN: [],
  FIELD_COORDINATOR: ['operations:read'],
  DRIVER: [],
};

@Injectable()
export class AuthorizationService {
  constructor(@Inject(IdentityService) private readonly identity: IdentityService) {}

  requireRole(actor: Actor, allowed: Role[]): void {
    if (!allowed.some((role) => actor.roles.includes(role))) throw new ForbiddenException('Insufficient role');
  }

  requireClient(actor: Actor): void {
    if (actor.kind !== 'CLIENT' || !actor.roles.includes('CLIENT')) {
      throw new ForbiddenException('Client account required');
    }
  }

  permissions(actor: Actor): string[] {
    return [...new Set(actor.roles.flatMap((role) => rolePermissions[role]))].sort();
  }

  async requireOwnerOrPermission(actor: Actor, ownerAccountId: string, permission: string, resourceType: string, resourceId: string): Promise<void> {
    if (actor.id === ownerAccountId) return;
    if (this.permissions(actor).includes(permission)) return;
    if (await this.identity.hasDelegation(actor.id, permission, resourceType, resourceId)) return;
    throw new ForbiddenException('Resource access denied');
  }

  requireCaseRead(actor: Actor, ownerAccountId: string, assignedTechnicianId: string | null): void {
    if (actor.id === ownerAccountId) return;
    if (actor.roles.some((role) => ['SUPER_ADMIN', 'ADMIN', 'SUPPORT', 'SALES'].includes(role))) return;
    if (actor.roles.includes('TECHNICIAN') && actor.id === assignedTechnicianId) return;
    throw new ForbiddenException('Service case access denied');
  }

  requireCaseOperationalAccess(actor: Actor, assignedTechnicianId: string | null): void {
    if (actor.roles.some((role) => ['SUPER_ADMIN', 'ADMIN'].includes(role))) return;
    if (actor.roles.includes('TECHNICIAN') && actor.id === assignedTechnicianId) return;
    throw new ForbiddenException('Service case operation denied');
  }

  requireDiagnosticWrite(actor: Actor, assignedTechnicianId: string | null): void {
    this.requireCaseOperationalAccess(actor, assignedTechnicianId);
  }

  requireQuoteWrite(actor: Actor, assignedTechnicianId: string | null): void {
    if (actor.roles.some((role) => ['SUPER_ADMIN', 'ADMIN', 'SALES'].includes(role))) return;
    if (actor.roles.includes('TECHNICIAN') && actor.id === assignedTechnicianId) return;
    throw new ForbiddenException('Quote operation denied');
  }

  requireMessagingStaff(actor: Actor): void {
    if (!actor.roles.some((role) => ['SUPER_ADMIN', 'ADMIN', 'SUPPORT', 'SALES'].includes(role))) throw new ForbiddenException('Messaging staff role required');
  }

  requireConversationAccess(actor: Actor, clientAccountId: string): void {
    if (actor.id === clientAccountId) return;
    this.requireMessagingStaff(actor);
  }

  requireWarrantyRead(actor: Actor, clientAccountId: string, assignedAgentId: string | null): void {
    if (actor.id === clientAccountId) return;
    if (actor.roles.some((role) => ['SUPER_ADMIN', 'ADMIN', 'SUPPORT', 'SALES'].includes(role))) return;
    if (actor.roles.includes('TECHNICIAN') && actor.id === assignedAgentId) return;
    throw new ForbiddenException('Warranty case access denied');
  }

  requireWarrantyStaff(actor: Actor): void {
    if (!actor.roles.some((role) => ['SUPER_ADMIN', 'ADMIN', 'SUPPORT', 'SALES'].includes(role))) throw new ForbiddenException('Warranty staff role required');
  }

  requireServiceCatalogAdmin(actor: Actor): void {
    if (!actor.roles.some((role) => ['SUPER_ADMIN', 'ADMIN'].includes(role))) throw new ForbiddenException('Service catalog administration required');
  }

  requireServiceRequestStaff(actor: Actor): void {
    if (!actor.roles.some((role) => ['SUPER_ADMIN', 'ADMIN', 'SUPPORT', 'SALES'].includes(role))) throw new ForbiddenException('Service request staff role required');
  }

  requireOperationsConsoleRead(actor: Actor): void {
    if (!actor.roles.some((role) => ['SUPER_ADMIN', 'ADMIN', 'SUPPORT', 'SALES', 'FIELD_COORDINATOR'].includes(role))) {
      throw new ForbiddenException('Operations console access denied');
    }
  }

  requireFieldOperations(actor: Actor): void {
    if (!actor.roles.some((role) => ['SUPER_ADMIN', 'ADMIN', 'FIELD_COORDINATOR'].includes(role))) throw new ForbiddenException('Field operations role required');
  }

  requireFieldRead(actor: Actor, technicianAccountId?: string): void {
    if (actor.roles.some((role) => ['SUPER_ADMIN', 'ADMIN', 'FIELD_COORDINATOR'].includes(role))) return;
    if (actor.roles.includes('TECHNICIAN') && actor.id === technicianAccountId) return;
    throw new ForbiddenException('Field operation access denied');
  }
}
