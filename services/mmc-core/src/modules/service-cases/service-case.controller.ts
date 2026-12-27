import { Body, Controller, Delete, Get, Inject, Param, Patch, Post, UseGuards } from '@nestjs/common';
import { AuthGuard } from '../security/auth.guard.js';
import { CurrentActor } from '../security/current-actor.decorator.js';
import type { Actor } from '../security/security.types.js';
import { CreateDeviceDto, CreateServiceCaseDto, TransitionServiceCaseDto, UpdateDeviceDto, UpdateServiceCaseDto } from './service-case.dto.js';
import { ServiceCaseService } from './service-case.service.js';

@Controller('v1')
@UseGuards(AuthGuard)
export class ServiceCaseController {
  constructor(@Inject(ServiceCaseService) private readonly serviceCases: ServiceCaseService) {}

  @Post('devices')
  createDevice(@CurrentActor() actor: Actor, @Body() body: CreateDeviceDto) {
    return this.serviceCases.createDevice(actor, body);
  }

  @Get('devices')
  listDevices(@CurrentActor() actor: Actor) {
    return this.serviceCases.listDevices(actor);
  }

  @Get('devices/:deviceId')
  getDevice(@CurrentActor() actor: Actor, @Param('deviceId') deviceId: string) {
    return this.serviceCases.getDevice(actor, deviceId);
  }

  @Patch('devices/:deviceId')
  updateDevice(@CurrentActor() actor: Actor, @Param('deviceId') deviceId: string, @Body() body: UpdateDeviceDto) {
    return this.serviceCases.updateDevice(actor, deviceId, body);
  }

  @Delete('devices/:deviceId')
  archiveDevice(@CurrentActor() actor: Actor, @Param('deviceId') deviceId: string) {
    return this.serviceCases.archiveDevice(actor, deviceId);
  }

  @Post('service-cases')
  createCase(@CurrentActor() actor: Actor, @Body() body: CreateServiceCaseDto) {
    return this.serviceCases.createCase(actor, body);
  }

  @Get('service-cases')
  listCases(@CurrentActor() actor: Actor) {
    return this.serviceCases.listCases(actor);
  }

  @Get('service-cases/:caseId')
  getCase(@CurrentActor() actor: Actor, @Param('caseId') caseId: string) {
    return this.serviceCases.getCaseForActor(actor, caseId);
  }

  @Patch('service-cases/:caseId')
  updateCase(@CurrentActor() actor: Actor, @Param('caseId') caseId: string, @Body() body: UpdateServiceCaseDto) {
    return this.serviceCases.updateCase(actor, caseId, body);
  }

  @Post('service-cases/:caseId/transitions')
  transition(@CurrentActor() actor: Actor, @Param('caseId') caseId: string, @Body() body: TransitionServiceCaseDto) {
    return this.serviceCases.transition(actor, caseId, body);
  }
}
