import { Body, Controller, Get, Inject, Param, Post, UseGuards } from '@nestjs/common';
import { AuthGuard } from '../security/auth.guard.js';
import { CurrentActor } from '../security/current-actor.decorator.js';
import type { Actor } from '../security/security.types.js';
import { CreateWarrantyCaseDto } from './warranty.dto.js';
import { WarrantyService } from './warranty.service.js';

@Controller('v1/warranty-cases')
@UseGuards(AuthGuard)
export class WarrantyController {
  constructor(@Inject(WarrantyService) private readonly warranty: WarrantyService) {}

  @Post()
  create(@CurrentActor() actor: Actor, @Body() body: CreateWarrantyCaseDto) {
    return this.warranty.create(actor, body);
  }

  @Get()
  list(@CurrentActor() actor: Actor) {
    return this.warranty.list(actor);
  }

  @Get(':caseId')
  get(@CurrentActor() actor: Actor, @Param('caseId') caseId: string) {
    return this.warranty.getForActor(actor, caseId);
  }

  @Get(':caseId/resolutions')
  resolutions(@CurrentActor() actor: Actor, @Param('caseId') caseId: string) {
    return this.warranty.listResolutions(actor, caseId);
  }

  @Post(':caseId/resolutions/:resolutionId/accept')
  accept(@CurrentActor() actor: Actor, @Param('caseId') caseId: string, @Param('resolutionId') resolutionId: string) {
    return this.warranty.acceptResolution(actor, caseId, resolutionId);
  }

  @Post(':caseId/resolutions/:resolutionId/decline')
  decline(@CurrentActor() actor: Actor, @Param('caseId') caseId: string, @Param('resolutionId') resolutionId: string) {
    return this.warranty.declineResolution(actor, caseId, resolutionId);
  }
}
