import { Controller, Get, Inject, Param, Post, UseGuards } from '@nestjs/common';
import { AuthGuard } from '../security/auth.guard.js';
import { CurrentActor } from '../security/current-actor.decorator.js';
import type { Actor } from '../security/security.types.js';
import { QuoteService } from './quote.service.js';

@Controller('v1')
@UseGuards(AuthGuard)
export class QuoteController {
  constructor(@Inject(QuoteService) private readonly quotes: QuoteService) {}

  @Get('service-cases/:caseId/diagnostics')
  listDiagnostics(@CurrentActor() actor: Actor, @Param('caseId') caseId: string) {
    return this.quotes.listDiagnostics(actor, caseId);
  }

  @Get('service-cases/:caseId/quotes')
  listQuotes(@CurrentActor() actor: Actor, @Param('caseId') caseId: string) {
    return this.quotes.listQuotes(actor, caseId);
  }

  @Post('service-cases/:caseId/quotes/:quoteId/accept')
  accept(@CurrentActor() actor: Actor, @Param('caseId') caseId: string, @Param('quoteId') quoteId: string) {
    return this.quotes.acceptQuote(actor, caseId, quoteId);
  }

  @Post('service-cases/:caseId/quotes/:quoteId/decline')
  decline(@CurrentActor() actor: Actor, @Param('caseId') caseId: string, @Param('quoteId') quoteId: string) {
    return this.quotes.declineQuote(actor, caseId, quoteId);
  }
}
