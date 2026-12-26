import { Body, Controller, Inject, Param, Post, UseGuards } from '@nestjs/common';
import { AuthGuard } from '../security/auth.guard.js';
import { CurrentActor } from '../security/current-actor.decorator.js';
import type { Actor } from '../security/security.types.js';
import { AssignWarrantyCaseDto, CreateResolutionDto, WarrantyTransitionDto } from './warranty.dto.js';
import { WarrantyService } from './warranty.service.js';

@Controller('v1/staff/warranty-cases')
@UseGuards(AuthGuard)
export class WarrantyStaffController {
  constructor(@Inject(WarrantyService) private readonly warranty: WarrantyService) {}

  @Post(':caseId/assign')
  assign(@CurrentActor() actor: Actor, @Param('caseId') caseId: string, @Body() body: AssignWarrantyCaseDto) {
    return this.warranty.assign(actor, caseId, body.staffAccountId);
  }

  @Post(':caseId/transitions')
  transition(@CurrentActor() actor: Actor, @Param('caseId') caseId: string, @Body() body: WarrantyTransitionDto) {
    return this.warranty.transition(actor, caseId, body);
  }

  @Post(':caseId/resolutions')
  createResolution(@CurrentActor() actor: Actor, @Param('caseId') caseId: string, @Body() body: CreateResolutionDto) {
    return this.warranty.createResolution(actor, caseId, body);
  }
}
