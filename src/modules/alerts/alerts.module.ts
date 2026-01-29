import { Module } from '@nestjs/common';
import { SequelizeModule } from '@nestjs/sequelize';
import { AlertsController } from './alerts.controller';
import { AlertsService } from './alerts.service';
import { SmartLockAlarmEvent } from '../smart-locks/entities/smart_lock_alarm_event.entity';
import { SmartGateEventLog } from '../smart-gate/entities/smart-gate-event-log.entity';
import { PermitLog } from '../permit/entities/permit_log.entity';
import { Permit } from '../permit/entities/permit.entity';
import { AlertProcessing } from '../../database/models/alert-processing.model';
import InventoryReminder from '../digitalized-tracking-system/entities/inventory-reminder.entity';

@Module({
  imports: [
    SequelizeModule.forFeature([
      SmartLockAlarmEvent,
      SmartGateEventLog,
      PermitLog,
      Permit,
      AlertProcessing,
      InventoryReminder,
    ]),
  ],
  controllers: [AlertsController],
  providers: [AlertsService],
})
export class AlertsModule {}

