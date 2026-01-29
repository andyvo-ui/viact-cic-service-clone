import { Module } from '@nestjs/common';
import { DigitalizedTrackingPullService } from './services/digitalized-tracking-pull.service';
import { DigitalizedTrackingPushService } from './services/digitalized-tracking-push.service';
import { PaginationService } from '../../common/services/pagination.service';
import Inventory from './entities/inventory.entity';
import InventoryReminder from './entities/inventory-reminder.entity';
import InventoryAlert from './entities/inventory-alert.entity';
import InventoryHistory from './entities/inventory-history.entity';
import InventoryCertificate from './entities/inventory-certificate.entity';
import { SequelizeModule } from '@nestjs/sequelize';
import { MessageQueueModule } from '../message-queue/message-queue.module';
import { MCPModule } from '../mcp/mcp.module';
import { PlantToolAlertMapper } from './mappers/plant-tool-alert.mapper';
import { PlantToolSoftwareMapper } from './mappers/plant-tool-software.mapper';
import { Company } from '../company/models/company';
import { CompanyModule } from '../company/company.module';
import { ObjectMapping } from '../objects-mapping/models/object_mapping.model';

// Digitalized Tracking System (Plant Tools/Machinery Management)
// Note: This is a SOFTWARE-based system, not a physical IoT device
@Module({
  imports: [
    SequelizeModule.forFeature([
      Inventory,
      InventoryReminder,
      InventoryAlert,
      InventoryHistory,
      InventoryCertificate,
      Company,
      ObjectMapping,
    ]),
    MessageQueueModule,
    MCPModule,
    CompanyModule,
  ],
  providers: [
    DigitalizedTrackingPullService,
    DigitalizedTrackingPushService,
    PaginationService,
    PlantToolAlertMapper,
    PlantToolSoftwareMapper, // Use Software mapper instead of Device mapper
  ],
  exports: [DigitalizedTrackingPullService],
})
export class DigitalizedTrackingSystemModule {}
