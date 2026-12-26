import { Body, Controller, Inject, Param, Post, UseGuards } from '@nestjs/common';
import { AuthGuard } from '../security/auth.guard.js';
import { CurrentActor } from '../security/current-actor.decorator.js';
import type { Actor } from '../security/security.types.js';
import { CreateDiagnosticDto } from './diagnostic.dto.js';
import { CreateQuoteDto } from './quote.dto.js';
import { QuoteService } from './quote.service.js';

@Controller('v1/staff/service-cases')
@UseGuards(AuthGuard)
export class QuoteStaffController {
  constructor(@Inject(QuoteService) private readonly quotes: QuoteService) {}

  @Post(':caseId/diagnostics')
  createDiagnostic(@CurrentActor() actor: Actor, @Param('caseId') caseId: string, @Body() body: CreateDiagnosticDto) {
    return this.quotes.createDiagnostic(actor, caseId, body);
  }

  @Post(':caseId/quotes')
  createQuote(@CurrentActor() actor: Actor, @Param('caseId') caseId: string, @Body() body: CreateQuoteDto) {
    return this.quotes.createQuote(actor, caseId, body);
  }
}
