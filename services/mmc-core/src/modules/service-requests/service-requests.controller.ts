import { Body, Controller, Delete, Get, Inject, Param, Patch, Post, UseGuards } from '@nestjs/common';
import { AuthGuard } from '../security/auth.guard.js';
import { CurrentActor } from '../security/current-actor.decorator.js';
import type { Actor } from '../security/security.types.js';
import { CreateServiceCatalogItemDto, UpdateServiceCatalogItemDto } from './service-catalog.dto.js';
import { ServiceCatalogService } from './service-catalog.service.js';
import { ConvertServiceRequestDto, CreateServiceRequestDto, QualifyServiceRequestDto, RejectServiceRequestDto, UpdateServiceRequestDto } from './service-request.dto.js';
import { ServiceRequestsService } from './service-requests.service.js';

@Controller('v1')
export class ServiceCatalogPublicController {
  constructor(@Inject(ServiceCatalogService) private readonly catalog: ServiceCatalogService) {}

  @Get('public/services') list() { return this.catalog.listPublic(); }
  @Get('public/services/:serviceId') get(@Param('serviceId') serviceId: string) { return this.catalog.getPublic(serviceId); }
}

@Controller('v1')
@UseGuards(AuthGuard)
export class ServiceRequestsController {
  constructor(@Inject(ServiceRequestsService) private readonly requests: ServiceRequestsService) {}

  @Post('service-requests') create(@CurrentActor() actor: Actor, @Body() body: CreateServiceRequestDto) { return this.requests.create(actor, body); }
  @Get('service-requests') list(@CurrentActor() actor: Actor) { return this.requests.list(actor); }
  @Get('service-requests/:requestId') get(@CurrentActor() actor: Actor, @Param('requestId') id: string) { return this.requests.getForActor(actor, id); }
  @Patch('service-requests/:requestId') update(@CurrentActor() actor: Actor, @Param('requestId') id: string, @Body() body: UpdateServiceRequestDto) { return this.requests.update(actor, id, body); }
  @Post('staff/service-requests/:requestId/qualify') qualify(@CurrentActor() actor: Actor, @Param('requestId') id: string, @Body() body: QualifyServiceRequestDto) { return this.requests.qualify(actor, id, body); }
  @Post('staff/service-requests/:requestId/reject') reject(@CurrentActor() actor: Actor, @Param('requestId') id: string, @Body() body: RejectServiceRequestDto) { return this.requests.reject(actor, id, body); }
  @Post('staff/service-requests/:requestId/convert-to-case') convert(@CurrentActor() actor: Actor, @Param('requestId') id: string, @Body() body: ConvertServiceRequestDto) { return this.requests.convertToCase(actor, id, body); }
}

@Controller('v1/staff/service-catalog')
@UseGuards(AuthGuard)
export class ServiceCatalogStaffController {
  constructor(@Inject(ServiceCatalogService) private readonly catalog: ServiceCatalogService) {}

  @Get() list(@CurrentActor() actor: Actor) { return this.catalog.listStaff(actor); }
  @Post() create(@CurrentActor() actor: Actor, @Body() body: CreateServiceCatalogItemDto) { return this.catalog.create(actor, body); }
  @Patch(':serviceId') update(@CurrentActor() actor: Actor, @Param('serviceId') id: string, @Body() body: UpdateServiceCatalogItemDto) { return this.catalog.update(actor, id, body); }
  @Delete(':serviceId') deactivate(@CurrentActor() actor: Actor, @Param('serviceId') id: string) { return this.catalog.deactivate(actor, id); }
}
