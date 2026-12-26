import { Body, Controller, Inject, Param, Post, UseGuards } from '@nestjs/common';
import { AuthGuard } from '../security/auth.guard.js';
import { CurrentActor } from '../security/current-actor.decorator.js';
import type { Actor } from '../security/security.types.js';
import { AssignTechnicianDto, VerifyOwnershipDto } from './service-case.dto.js';
import { ServiceCaseService } from './service-case.service.js';

@Controller('v1/staff/service-cases')
@UseGuards(AuthGuard)
export class ServiceCaseStaffController {
  constructor(@Inject(ServiceCaseService) private readonly serviceCases: ServiceCaseService) {}

  @Post(':caseId/assign')
  assign(@CurrentActor() actor: Actor, @Param('caseId') caseId: string, @Body() body: AssignTechnicianDto) {
    return this.serviceCases.assignTechnician(actor, caseId, body.technicianAccountId);
  }

  @Post(':caseId/ownership-proof/verify')
  verifyOwnership(@CurrentActor() actor: Actor, @Param('caseId') caseId: string, @Body() body: VerifyOwnershipDto) {
    return this.serviceCases.verifyOwnership(actor, caseId, body.evidenceRef);
  }
}
