import { Module } from '@nestjs/common';
import { AuditService } from './audit.service.js';
import { AuthGuard } from './auth.guard.js';
import { AuthorizationService } from './authorization.service.js';
import { CustomerProfileController } from './customer-profile.controller.js';
import { IdentityService } from './identity.service.js';
import { OidcTokenVerifier } from './oidc-token-verifier.service.js';
import { SecurityController } from './security.controller.js';
import { StaffController } from './staff.controller.js';

@Module({
  controllers: [SecurityController, CustomerProfileController, StaffController],
  providers: [AuditService, AuthGuard, AuthorizationService, IdentityService, OidcTokenVerifier],
  exports: [IdentityService, AuthGuard, AuthorizationService, AuditService, OidcTokenVerifier],
})
export class SecurityModule {}
