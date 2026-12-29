import { Body, Controller, Delete, Get, Inject, Param, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { AuthGuard } from '../security/auth.guard.js';
import { CurrentActor } from '../security/current-actor.decorator.js';
import type { Actor } from '../security/security.types.js';
import { AppointmentDecisionDto, CreateAppointmentDto, CreateAvailabilityDto, CreateFieldAssignmentDto, CreateServiceLocationDto, CreateServiceZoneDto, FieldVisitEventDto, RescheduleAppointmentDto, UpdateServiceZoneDto } from './field-operations.dto.js';
import { FieldOperationsService } from './field-operations.service.js';

@Controller('v1/public/service-zones')
export class PublicServiceZonesController {
  constructor(@Inject(FieldOperationsService) private readonly operations: FieldOperationsService) {}
  @Get() list() { return this.operations.listPublicZones(); }
}

@Controller('v1')
@UseGuards(AuthGuard)
export class FieldOperationsController {
  constructor(@Inject(FieldOperationsService) private readonly operations: FieldOperationsService) {}

  @Post('service-requests/:requestId/location') createLocation(@CurrentActor() actor: Actor, @Param('requestId') requestId: string, @Body() body: CreateServiceLocationDto) { return this.operations.createLocation(actor, requestId, body); }
  @Get('service-requests/:requestId/location') getLocation(@CurrentActor() actor: Actor, @Param('requestId') requestId: string) { return this.operations.getLocation(actor, requestId); }
  @Delete('service-requests/:requestId/location') archiveLocation(@CurrentActor() actor: Actor, @Param('requestId') requestId: string) { return this.operations.archiveLocation(actor, requestId); }
  @Get('service-requests/:requestId/progress') getClientProgress(@CurrentActor() actor: Actor, @Param('requestId') requestId: string) { return this.operations.getClientProgress(actor, requestId); }
  @Get('service-requests/:requestId/appointment-windows') listAppointmentWindows(@CurrentActor() actor: Actor, @Param('requestId') requestId: string, @Query('from') from?: string, @Query('to') to?: string) { return this.operations.listAppointmentWindows(actor, requestId, from, to); }

  @Post('service-requests/:requestId/appointments') createAppointment(@CurrentActor() actor: Actor, @Param('requestId') requestId: string, @Body() body: CreateAppointmentDto) { return this.operations.createAppointment(actor, requestId, body); }
  @Get('appointments') listAppointments(@CurrentActor() actor: Actor) { return this.operations.listAppointments(actor); }
  @Get('appointments/:appointmentId') getAppointment(@CurrentActor() actor: Actor, @Param('appointmentId') id: string) { return this.operations.getAppointment(actor, id); }
  @Post('staff/appointments/:appointmentId/confirm') confirmAppointment(@CurrentActor() actor: Actor, @Param('appointmentId') id: string, @Body() body: AppointmentDecisionDto) { return this.operations.confirmAppointment(actor, id, body); }
  @Post('staff/appointments/:appointmentId/reschedule') rescheduleAppointment(@CurrentActor() actor: Actor, @Param('appointmentId') id: string, @Body() body: RescheduleAppointmentDto) { return this.operations.rescheduleAppointment(actor, id, body); }
  @Post('staff/appointments/:appointmentId/cancel') cancelAppointment(@CurrentActor() actor: Actor, @Param('appointmentId') id: string, @Body() body: AppointmentDecisionDto) { return this.operations.cancelAppointment(actor, id, body); }

  @Get('staff/service-zones') listZones(@CurrentActor() actor: Actor) { return this.operations.listZones(actor); }
  @Post('staff/service-zones') createZone(@CurrentActor() actor: Actor, @Body() body: CreateServiceZoneDto) { return this.operations.createZone(actor, body); }
  @Patch('staff/service-zones/:zoneId') updateZone(@CurrentActor() actor: Actor, @Param('zoneId') id: string, @Body() body: UpdateServiceZoneDto) { return this.operations.updateZone(actor, id, body); }
  @Delete('staff/service-zones/:zoneId') archiveZone(@CurrentActor() actor: Actor, @Param('zoneId') id: string) { return this.operations.archiveZone(actor, id); }

  @Get('staff/technician-availability') listAvailability(@CurrentActor() actor: Actor) { return this.operations.listAvailability(actor); }
  @Post('staff/technician-availability') createAvailability(@CurrentActor() actor: Actor, @Body() body: CreateAvailabilityDto) { return this.operations.createAvailability(actor, body); }
  @Get('staff/field-assignments') listAssignments(@CurrentActor() actor: Actor) { return this.operations.listAssignments(actor); }
  @Post('staff/field-assignments') createAssignment(@CurrentActor() actor: Actor, @Body() body: CreateFieldAssignmentDto) { return this.operations.createAssignment(actor, body); }
  @Get('staff/field-assignments/:assignmentId') getAssignment(@CurrentActor() actor: Actor, @Param('assignmentId') id: string) { return this.operations.getAssignment(actor, id); }
  @Post('staff/field-assignments/:assignmentId/events') recordVisitEvent(@CurrentActor() actor: Actor, @Param('assignmentId') id: string, @Body() body: FieldVisitEventDto) { return this.operations.recordVisitEvent(actor, id, body); }
}
