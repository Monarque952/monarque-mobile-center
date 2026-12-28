import { forwardRef, Module } from '@nestjs/common';
import { AuditService } from './audit.service.js';
import { AuthGuard } from './auth.guard.js';
import { AuthorizationService } from './authorization.service.js';
import { CustomerProfileController } from './customer-profile.controller.js';
import { IdentityService } from './identity.service.js';
import { InternalAuthController } from './internal-auth.controller.js';
import { InternalAuthService } from './internal-auth.service.js';
import { SecurityController } from './security.controller.js';
import { StaffController } from './staff.controller.js';
import { OutboxModule } from '../outbox/outbox.module.js';
import { AuthRateLimitGuard } from './auth-rate-limit.guard.js';
import { DistributedRateLimitService } from './distributed-rate-limit.service.js';

@Module({
  imports: [forwardRef(() => OutboxModule)],
  controllers: [SecurityController, CustomerProfileController, StaffController, InternalAuthController],
  providers: [AuditService, AuthGuard, AuthorizationService, IdentityService, InternalAuthService, AuthRateLimitGuard, DistributedRateLimitService],
  exports: [IdentityService, AuthGuard, AuthorizationService, AuditService, InternalAuthService],
})
export class SecurityModule {}
