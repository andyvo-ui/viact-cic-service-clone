import {
  Injectable,
  BadRequestException,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { ClickHouseService } from '../clickhouse/clickhouse.service';
import { SmartLockAlarmEvent } from '../smart-locks/entities/smart_lock_alarm_event.entity';
import Detection from '../ai-camera/entities/detection.entity';
import { PermitLog } from '../permit/entities/permit_log.entity';
import { Permit } from '../permit/entities/permit.entity';
import {
  AlertUpdateRequestDto,
  SpAlertUpdate,
} from './dto/alert-update-request.dto';
import { CicDeviceCategory } from '../mcp/enums/device-category.enum';
import { CicSoftwareCategory } from '../mcp/enums/software-category.enum';
import { AlertRepo } from './alert-repo.interface';
import { AlertProcessing } from '../../database/models/alert-processing.model';
import InventoryReminder from '../digitalized-tracking-system/entities/inventory-reminder.entity';

@Injectable()
export class AlertsService {
  constructor(
    private readonly clickhouseService: ClickHouseService,
    @InjectModel(SmartLockAlarmEvent)
    private readonly smartLockAlarmRepo: typeof SmartLockAlarmEvent,
    @InjectModel(PermitLog)
    private readonly permitLogRepo: typeof PermitLog,
    @InjectModel(AlertProcessing)
    private readonly alertProcessingRepo: typeof AlertProcessing,
    @InjectModel(InventoryReminder)
    private readonly inventoryReminderRepo: typeof InventoryReminder,
  ) { }

  async verifyAlertsExistAndUpdate(alerts: AlertUpdateRequestDto[]): Promise<void> {
    if (!Array.isArray(alerts) || alerts.length === 0) {
      throw new BadRequestException('Request body must be a non-empty array');
    }

    const grouped = new Map<
      string,
      { repo: AlertRepo; items: SpAlertUpdate[] }
    >();

    // Group alerts by category4S and convert items to SpAlertUpdate
    for (const alert of alerts) {
      const category4S = alert.category4S;
      const repo = this.getRepo(category4S);
      const spAlert = alert.toSPAlert(category4S);

      const existingGroup = grouped.get(category4S);
      if (existingGroup) {
        existingGroup.items.push(spAlert);
      } else {
        grouped.set(category4S, { repo, items: [spAlert] });
      }
    }

    // Check all alerts must be found in the database
    for (const { repo, items } of grouped.values()) {
      for (const item of items) {
        const existing = await repo.get(item.alertId);
        if (!existing) {
          throw new NotFoundException(`Alert not found: ${item.alertId}`);
        }
      }
    }

    // Upsert alert processing records
    for (const { items } of grouped.values()) {
      for (const item of items) {
        await this.alertProcessingRepo.upsert({
          siteId: item.siteId,
          category4S: item.category4S,
          alertId: item.alertId,
          alertStatus: item.alertStatus,
        } as any);
      }
    }
  }

  /**
   * Resolve an AlertRepo implementation based on category4S.
   * For now, update() is a no-op and only get() is used.
   */
  private getRepo(category4S: string): AlertRepo {
    const cat = category4S as CicDeviceCategory | CicSoftwareCategory;

    switch (cat) {
      case CicDeviceCategory.SMART_MONITORING_DEVICE: {
        return {
          get: async (alertId: string) => {
            const query = `
              SELECT count() AS total
              FROM iot_raw_data.smart_watch_alert_events
              WHERE id = {alertId:String}
            `;
            const result = await this.clickhouseService.query<{ total: number }>(
              query,
              { alertId },
            );
            return result[0]?.total ? true : null;
          },
          update: async () => {
            // TODO: implement status update for smart-monitoring-device alerts
          },
        };
      }
      case CicDeviceCategory.CONFINED_SPACE: {
        return {
          get: async (alertId: string) => {
            const query = `
              SELECT count() AS total
              FROM iot_raw_data.gas_meter_alert_events
              WHERE id = {alertId:String}
            `;
            const result = await this.clickhouseService.query<{ total: number }>(
              query,
              { alertId },
            );
            return Number(result[0]?.total || 0) > 0 ? true : null;
          },
          update: async () => {
            // TODO: implement status update for confined-space alerts
          },
        };
      }
      case CicDeviceCategory.DIGITALISED_TRACKING_SYSTEM: {
        return {
          get: async (alertId: string) => {
            const found = await this.inventoryReminderRepo.findOne({
              where: { id: alertId },
            });
            return found ?? null;
          },
          update: async () => {
            // TODO: implement status update for digitalised-tracking-system alerts
          },
        };
      }
      case CicDeviceCategory.LOCK_KEY: {
        return {
          get: async (alertId: string) => {
            const found = await this.smartLockAlarmRepo.findOne({
              where: { id: alertId },
            });
            return found ?? null;
          },
          update: async () => {
            // TODO: implement status update for lock-key alerts
          },
        };
      }
      case CicDeviceCategory.AI_MONITORING:
      case CicDeviceCategory.TOWER_CRANE:
      case CicDeviceCategory.MOBILE_PLANT_OPERATION:
        return {
          get: async (alertId: string) => {
            const found = await Detection.findByPk(alertId);
            return found ?? null;
          },
          update: async () => {
            // TODO: implement status update for AI-monitoring-related alerts
          },
        };
      case CicSoftwareCategory.E_PERMIT: {
        return {
          get: async (alertId: string) => {
            const log = await this.permitLogRepo.findByPk(alertId, {
              include: [
                {
                  model: Permit,
                  as: 'permit',
                },
              ],
            });
            return log ?? null;
          },
          update: async () => {
            // TODO: implement status update for e-permit alerts
          },
        };
      }

      case CicSoftwareCategory.DIGITALISED_TRACKING_SYSTEM:
      case CicDeviceCategory.MEWP:
      case CicDeviceCategory.SCAFFOLD_COUPLER:
      default:
        throw new BadRequestException(`Unsupported category4S: ${category4S}`);
    }
  }
}

