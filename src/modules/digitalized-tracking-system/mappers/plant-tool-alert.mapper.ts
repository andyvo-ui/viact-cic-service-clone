import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import InventoryReminder from '../entities/inventory-reminder.entity';
import Inventory from '../entities/inventory.entity';
import { McpAlertMapper } from '../../mcp/interfaces/mcp-alert-mapper.interface';
import {
  McpAlert,
  McpAlertUpdate,
} from '../../mcp/interfaces/mcp-alert.interface';
import { CompanyService } from 'src/modules/company/services/company.service';
import { CicSoftwareCategory } from '../../mcp/enums/software-category.enum';
import { determineAlertType, ALERT_TYPE_MAP } from '../constants';

@Injectable()
export class PlantToolAlertMapper implements McpAlertMapper<
  InventoryReminder[] | InventoryReminder
> {
  constructor(
    @InjectModel(Inventory)
    private readonly inventoryRepository: typeof Inventory,
    private readonly companyService: CompanyService,
  ) {}

  async toAlert(
    source: InventoryReminder[] | InventoryReminder,
  ): Promise<McpAlert[]> {
    const reminders = Array.isArray(source) ? source : [source];

    const inventoryIds = reminders.map((r) => r.inventoryId);
    const inventories = await this.getInventoriesByIds(inventoryIds);

    const companyCodes = Object.values(inventories).map(
      (inv) => inv.company_code,
    );
    const companyMapping =
      await this.companyService.findAndMapCompanyCodeWithCicSiteId(
        companyCodes,
      );

    return reminders
      .map((reminder) => {
        const inventory = inventories[reminder.inventoryId];
        if (!inventory) return null;

        return this.mapReminderToAlert(reminder, inventory, companyMapping);
      })
      .filter((alert): alert is McpAlert => alert !== null);
  }

  async toAlertUpdate(
    source: InventoryReminder[] | InventoryReminder,
  ): Promise<McpAlertUpdate[]> {
    const reminders = Array.isArray(source) ? source : [source];

    const inventoryIds = reminders.map((r) => r.inventoryId);
    const inventories = await this.getInventoriesByIds(inventoryIds);

    const companyCodes = Object.values(inventories).map(
      (inv) => inv.company_code,
    );
    const companyMapping =
      await this.companyService.findAndMapCompanyCodeWithCicSiteId(
        companyCodes,
      );

    return reminders
      .map((reminder) => {
        const inventory = inventories[reminder.inventoryId];
        if (!inventory) return null;

        // toAlertUpdate returns the same structure as toAlert
        // McpAlertUpdate just has optional fields
        const alert = this.mapReminderToAlert(
          reminder,
          inventory,
          companyMapping,
        );
        return alert as McpAlertUpdate;
      })
      .filter((alert): alert is McpAlertUpdate => alert !== null);
  }

  private async getInventoriesByIds(
    inventoryIds: string[],
  ): Promise<Record<string, Inventory>> {
    const inventories = await this.inventoryRepository.findAll({
      where: {
        id: inventoryIds,
      },
    });

    return inventories.reduce(
      (acc, inventory) => {
        acc[inventory.id] = inventory;
        return acc;
      },
      {} as Record<string, Inventory>,
    );
  }

  private mapReminderToAlert(
    reminder: InventoryReminder,
    inventory: Inventory,
    companyMapping: { [key: string]: { siteId: string; cicSiteId?: number } },
  ): McpAlert {
    const siteId = inventory.company_code; // company_code → siteId
    const cicSiteId = companyMapping[siteId]?.cicSiteId;
    // Software category for alerts
    const category4S = CicSoftwareCategory.DIGITALISED_TRACKING_SYSTEM;
    // For software alerts, deviceSn should be machineId (equipmentId) to match software data structure
    // This is consistent with plantToolProperties.machineId in software data
    const deviceSn = inventory.equipmentId; // equipmentId → deviceSn (machine identifier)

    // Determine alert type based on inventory status and dates
    const alertType = determineAlertType(
      {
        status: inventory.status,
        cert_to: inventory.cert_to,
        last_maintenance_date: inventory.last_maintenance_date,
      },
      {
        time: reminder.time,
        type: reminder.type,
      },
    );

    // Get alert message in multiple languages
    const alertMessage = ALERT_TYPE_MAP[alertType] || ALERT_TYPE_MAP.others;

    // Map is_sent to alertStatus
    // 0 - Unprocessed, 1 - Processing, 2 - Processed
    const alertStatus = reminder.is_sent ? 2 : 0; // is_sent → alertStatus

    // Convert created_at from string to Date if needed (for RabbitMQ plain objects)
    const alertTime =
      reminder.created_at instanceof Date
        ? reminder.created_at
        : typeof reminder.created_at === 'string'
          ? new Date(reminder.created_at)
          : reminder.created_at || new Date();

    return {
      category4S,
      siteId,
      cicSiteId,
      deviceSn,
      pushAt: new Date().toISOString(),

      alertProperties: {
        alertId: reminder.id, // reminder.id → alertId
        alertType, // calculated → alertType
        alertLevel: 0, // default: Notification
        alertStatus, // is_sent → alertStatus (0=Unprocessed, 2=Processed)
        alertMessage, // from ALERT_TYPE_MAP → alertMessage (multilingual)
        alertTime: alertTime.toISOString(), // created_at → alertTime
      },

      additionalProperties: {
        // NotifyRecipient information not available in source data
        notifyRecipient: {
          name: 'N/A', // not available
          phone: 'N/A', // not available
        },
      },
    };
  }
}
