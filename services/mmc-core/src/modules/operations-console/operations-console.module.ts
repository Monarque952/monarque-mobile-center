import { Module } from '@nestjs/common';
import { SecurityModule } from '../security/security.module.js';
import { OperationsConsoleController } from './operations-console.controller.js';
import { OperationsConsoleService } from './operations-console.service.js';

@Module({
  imports: [SecurityModule],
  controllers: [OperationsConsoleController],
  providers: [OperationsConsoleService],
})
export class OperationsConsoleModule {}
