import { Controller, Get, Inject, Query, UseGuards } from '@nestjs/common';
import { AuthGuard } from '../security/auth.guard.js';
import { CurrentActor } from '../security/current-actor.decorator.js';
import type { Actor } from '../security/security.types.js';
import { OperationsOverviewQueryDto } from './operations-console.dto.js';
import { OperationsConsoleService } from './operations-console.service.js';

@Controller('v1/staff/operations')
@UseGuards(AuthGuard)
export class OperationsConsoleController {
  constructor(@Inject(OperationsConsoleService) private readonly operations: OperationsConsoleService) {}

  @Get('overview')
  overview(@CurrentActor() actor: Actor, @Query() query: OperationsOverviewQueryDto) {
    return this.operations.overview(actor, query);
  }
}
