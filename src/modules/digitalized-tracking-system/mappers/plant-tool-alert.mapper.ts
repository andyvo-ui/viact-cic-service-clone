import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import InventoryAlert from '../entities/inventory-alert.entity';
import Inventory from '../entities/inventory.entity';
import { McpAlertMapper } from '../../mcp/interfaces/mcp-alert-mapper.interface';
import {
  McpAlert,
  McpAlertUpdate,
} from '../../mcp/interfaces/mcp-alert.interface';
import { CompanyService } from '../../company/services/company.service';
import { CicSoftwareCategory } from '../../mcp/enums/software-category.enum';
import { ALERT_TYPE_MAP } from '../constants';
import { AlertTypeCode } from '../enums/alert-type-code.enum';
import { McpAlertMessage } from '../../mcp/interfaces/mcp-alert-message.interface';

@Injectable()
export class PlantToolAlertMapper implements McpAlertMapper<
  InventoryAlert[] | InventoryAlert
> {
  constructor(
    @InjectModel(Inventory)
    private readonly inventoryRepository: typeof Inventory,
    private readonly companyService: CompanyService,
  ) {}

  async toAlert(
    source: InventoryAlert[] | InventoryAlert,
  ): Promise<McpAlert[]> {
    const alerts = Array.isArray(source) ? source : [source];

    const inventoryIds = alerts.map((a) => a.inventoryId);
    const inventories = await this.getInventoriesByIds(inventoryIds);

    const companyCodes = Object.values(inventories).map(
      (inv) => inv.company_code,
    );
    const companyMapping =
      await this.companyService.findAndMapCompanyCodeWithCicSiteId(
        companyCodes,
      );

    return alerts
      .map((alert) => {
        const inventory = inventories[alert.inventoryId];
        if (!inventory) return null;

        return this.mapAlertToMcpAlert(alert, inventory, companyMapping);
      })
      .filter((mcpAlert): mcpAlert is McpAlert => mcpAlert !== null);
  }

  async toAlertUpdate(
    source: InventoryAlert[] | InventoryAlert,
  ): Promise<McpAlertUpdate[]> {
    const alerts = Array.isArray(source) ? source : [source];

    const inventoryIds = alerts.map((a) => a.inventoryId);
    const inventories = await this.getInventoriesByIds(inventoryIds);

    const companyCodes = Object.values(inventories).map(
      (inv) => inv.company_code,
    );
    const companyMapping =
      await this.companyService.findAndMapCompanyCodeWithCicSiteId(
        companyCodes,
      );

    return alerts
      .map((alert) => {
        const inventory = inventories[alert.inventoryId];
        if (!inventory) return null;

        // toAlertUpdate returns the same structure as toAlert
        // McpAlertUpdate just has optional fields
        const mcpAlert = this.mapAlertToMcpAlert(
          alert,
          inventory,
          companyMapping,
        );
        return mcpAlert as McpAlertUpdate;
      })
      .filter((mcpAlert): mcpAlert is McpAlertUpdate => mcpAlert !== null);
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

  private mapAlertToMcpAlert(
    alert: InventoryAlert,
    inventory: Inventory,
    companyMapping: { [key: string]: { siteId: string; cicSiteId?: number } },
  ): McpAlert {
    // Use company_code from alert if available, otherwise from inventory
    const companyCode = alert.company_code || inventory.company_code;
    const mapping = companyMapping[companyCode];
    const siteId = mapping?.siteId || companyCode;
    const cicSiteId = mapping?.cicSiteId;
    // Software category for alerts
    const category4S = CicSoftwareCategory.DIGITALISED_TRACKING_SYSTEM;
    // Use equipmentId from alert if available, otherwise from inventory
    const deviceSn = alert.equipmentId || inventory.equipmentId;

    // Map alert_type to alertType according to CIC docs:
    // 'reminder' -> AlertTypeCode.CHECK_REMINDERS or AlertTypeCode.FAILURE_INSPECT_ON_TIME
    // 'expired' -> AlertTypeCode.CERTIFICATE_EXPIRATION
    // others -> AlertTypeCode.OTHERS
    //
    // Logic to distinguish CHECK_REMINDERS vs FAILURE_INSPECT_ON_TIME:
    // - FAILURE_INSPECT_ON_TIME: Inspection deadline has passed (cert_to expired or overdue maintenance)
    // - CHECK_REMINDERS: Reminder to check before deadline
    let alertType: AlertTypeCode;
    if (alert.alert_type === 'reminder') {
      // Check if it's a failure to inspect (deadline has passed)
      const now = new Date();
      let isFailure = false;

      // Check 1: Certificate has expired (cert_to has passed)
      if (alert.cert_to) {
        const certToDate = new Date(alert.cert_to);
        if (certToDate.getTime() < now.getTime()) {
          isFailure = true;
        }
      }

      // Check 2: Overdue maintenance (if last_maintenance_date exists in inventory)
      if (!isFailure && inventory.last_maintenance_date) {
        const lastMaintenanceDate = new Date(inventory.last_maintenance_date);
        const daysSinceMaintenance = Math.floor(
          (now.getTime() - lastMaintenanceDate.getTime()) /
            (1000 * 60 * 60 * 24),
        );
        // If more than 90 days (3 months) since last maintenance -> failure
        if (daysSinceMaintenance > 90) {
          isFailure = true;
        }
      }

      // Check 3: Inventory status is EXPIRED
      if (!isFailure && inventory.status) {
        const status = inventory.status.toUpperCase();
        if (status === 'EXPIRED') {
          isFailure = true;
        }
      }

      alertType = isFailure
        ? AlertTypeCode.FAILURE_INSPECT_ON_TIME
        : AlertTypeCode.CHECK_REMINDERS;
    } else if (alert.alert_type === 'expired') {
      alertType = AlertTypeCode.CERTIFICATE_EXPIRATION;
    } else {
      alertType = AlertTypeCode.OTHERS;
    }

    // Use alert message from alert table, or fallback to ALERT_TYPE_MAP
    let alertMessage: McpAlertMessage;
    if (alert.message) {
      // If message is JSON string, parse it; otherwise use as single language
      try {
        const parsed = JSON.parse(alert.message) as unknown;
        if (
          typeof parsed === 'object' &&
          parsed !== null &&
          'en-HK' in parsed &&
          'zh-HK' in parsed &&
          'zh-CN' in parsed
        ) {
          alertMessage = parsed as McpAlertMessage;
        } else {
          // Single language message (English), set zh-HK and zh-CN to "N/A"
          alertMessage = {
            'en-HK': alert.message,
            'zh-HK': 'N/A',
            'zh-CN': 'N/A',
          };
        }
      } catch {
        // Parse failed, use as single language (English), set zh-HK and zh-CN to "N/A"
        alertMessage = {
          'en-HK': alert.message,
          'zh-HK': 'N/A',
          'zh-CN': 'N/A',
        };
      }
    } else {
      // Fallback to ALERT_TYPE_MAP
      alertMessage =
        ALERT_TYPE_MAP[alertType] || ALERT_TYPE_MAP[AlertTypeCode.OTHERS];
    }

    // Map alertStatus (processing status)
    // alert.status is INVENTORY_STATUS enum (CHECKING_REQUIRED, CHECKING, CHECKED, EXPIRED, LOST)
    // alertStatus is processing status: 0 - Unprocessed, 1 - Processing, 2 - Processed
    // Since there's no separate field for alert processing status, default to Unprocessed
    const alertStatus = 0; // default: Unprocessed

    // Convert created_at from string to Date if needed (for RabbitMQ plain objects)
    let alertTime: Date;
    if (alert.created_at instanceof Date) {
      alertTime = alert.created_at;
    } else if (typeof alert.created_at === 'string') {
      alertTime = new Date(alert.created_at);
    } else {
      alertTime = alert.created_at || new Date();
    }

    return {
      category4S,
      siteId,
      cicSiteId,
      deviceSn,
      pushAt: new Date().toISOString(),

      alertProperties: {
        alertId: alert.id, // alert.id → alertId
        alertType: alertType as string, // AlertTypeCode enum value as string
        alertLevel: 0, // default: Notification
        alertStatus, // from status → alertStatus (0=Unprocessed, 1=Processing, 2=Processed)
        alertMessage, // from message field or ALERT_TYPE_MAP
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
