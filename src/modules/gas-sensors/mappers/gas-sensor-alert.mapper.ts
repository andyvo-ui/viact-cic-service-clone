import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { McpAlertMapper } from '../../mcp/interfaces/mcp-alert-mapper.interface';
import {
  McpAlert,
  McpAlertUpdate,
} from '../../mcp/interfaces/mcp-alert.interface';
import {
  GasMeterAlertEvent,
  GasMeterAlertEventWithDevice,
} from '../entities/gas-meter-alert-event.interface';
import { GasMeterEvent } from '../entities/gas-meter-event.interface';
import { CicDeviceCategory } from '../../mcp/enums/device-category.enum';
import { encodeDeviceSn } from '../../device/device.utils';
import { CompanyService } from '../../company/services/company.service';
import { AlertStatus } from '../../mcp/enums/alert-status.enum';
import { ClickHouseService } from '../../clickhouse/clickhouse.service';
import moment from 'moment-timezone';
import {
  getAlertMessage,
  getAlertType,
} from '../constants/alert-type.constant';

@Injectable()
export class GasSensorAlertMapper implements McpAlertMapper<
  GasMeterAlertEvent[] | GasMeterAlertEvent
> {
  private readonly logger = new Logger(GasSensorAlertMapper.name);
  private readonly tableName: string;

  constructor(
    private readonly companyService: CompanyService,
    private readonly clickhouseService: ClickHouseService,
    private readonly configService: ConfigService,
  ) {
    const database = this.configService.get<string>(
      'clickhouse.database',
      'iot_raw_data',
    );
    this.tableName = `${database}.gas_meter_events`;
  }

  async toAlert(
    source: GasMeterAlertEvent[] | GasMeterAlertEvent,
  ): Promise<McpAlert[]> {
    const alertEvents = this.normalizeToArray(source);
    const alertsWithDeviceInfo =
      await this.fetchAlertEventsWithDeviceInfo(alertEvents);
    const companyMapping = await this.getCompanyMapping(alertsWithDeviceInfo);
    return alertsWithDeviceInfo.map((alert) =>
      this.mapEventToAlert(alert, companyMapping[alert.company_code || '']),
    );
  }

  async toAlertUpdate(
    source: GasMeterAlertEvent[] | GasMeterAlertEvent,
  ): Promise<McpAlertUpdate[]> {
    const alertEvents = this.normalizeToArray(source);
    const alertsWithDeviceInfo =
      await this.fetchAlertEventsWithDeviceInfo(alertEvents);
    const companyMapping = await this.getCompanyMapping(alertsWithDeviceInfo);
    return alertsWithDeviceInfo.map((alert) =>
      this.mapEventToAlert(alert, companyMapping[alert.company_code || '']),
    );
  }

  private normalizeToArray(
    source: GasMeterAlertEvent[] | GasMeterAlertEvent,
  ): GasMeterAlertEvent[] {
    return Array.isArray(source) ? source : [source];
  }

  private async getCompanyMapping(
    alerts: GasMeterAlertEventWithDevice[],
  ): Promise<Record<string, { siteId: string; cicSiteId?: number }>> {
    const companyCodes = alerts
      .map((alert) => alert.company_code)
      .filter((code): code is string => code !== null && code !== undefined);
    return await this.companyService.findAndMapCompanyCodeWithCicSiteId(
      companyCodes,
    );
  }

  private async fetchAlertEventsWithDeviceInfo(
    alertEvents: GasMeterAlertEvent[],
  ): Promise<GasMeterAlertEventWithDevice[]> {
    const eventIds = alertEvents.map((alert) => alert.event_id);

    const events = await this.queryClickHouseForEvents(eventIds);
    const eventMap = this.createEventMap(events);

    return alertEvents.map((alert) => {
      const event = eventMap.get(alert.event_id);
      return this.mergeAlertWithEvent(alert, event!);
    });
  }

  private async queryClickHouseForEvents(
    eventIds: string[],
  ): Promise<GasMeterEvent[]> {
    const eventIdPlaceholders = eventIds
      .map((_, i) => `{id${i}:String}`)
      .join(',');
    const query = `
      SELECT *
      FROM ${this.tableName}
      WHERE id IN (${eventIdPlaceholders})
    `;

    const params: Record<string, string> = {};
    eventIds.forEach((id, i) => {
      params[`id${i}`] = id;
    });

    return await this.clickhouseService.query<GasMeterEvent>(query, params);
  }

  private createEventMap(events: GasMeterEvent[]): Map<string, GasMeterEvent> {
    const eventMap = new Map<string, GasMeterEvent>();
    for (const event of events) {
      eventMap.set(event.id, event);
    }
    return eventMap;
  }

  private mergeAlertWithEvent(
    alert: GasMeterAlertEvent,
    event: GasMeterEvent,
  ): GasMeterAlertEventWithDevice {
    return {
      ...alert,
      ...event,
      id: alert.id,
    };
  }

  private mapEventToAlert(
    alertEvent: GasMeterAlertEventWithDevice,
    mapping?: { siteId: string; cicSiteId?: number },
  ): McpAlert {
    const deviceSn = this.encodeDeviceSn(alertEvent.sn || '');
    const siteId = mapping?.siteId || alertEvent.company_code || '';
    const alertType = getAlertType(alertEvent.messages[0]);
    const alertLevel = this.getAlertLevel(alertEvent.level);
    const alertMessage = getAlertMessage(alertType);
    const alertTime = moment(alertEvent.created_at).toISOString();
    const pushTime = moment(alertEvent.date_last_seen_utc).toISOString();

    return {
      category4S: CicDeviceCategory.CONFINED_SPACE,
      siteId,
      cicSiteId: mapping?.cicSiteId,
      deviceSn,
      pushAt: pushTime,
      alertProperties: {
        alertId: alertEvent.id,
        alertType: alertType.toString(),
        alertLevel,
        alertStatus: AlertStatus.UNPROCESSED,
        alertMessage: {
          'en-HK': alertMessage['en-HK'],
          'zh-HK': alertMessage['zh-HK'],
          'zh-CN': alertMessage['zh-CN'],
        },
        alertTime,
        alertNum: alertEvent.break_rule_value ?? 0,
      },
      additionalProperties: {
        longitude: alertEvent.longitude ?? null,
        latitude: alertEvent.latitude ?? null,
        description: alertEvent.source || null,
        thresholdMax:
          alertEvent.alert_rules?.find(
            (rule) => rule.operator === 'greaterThan',
          )?.value ?? null,
        thresholdMin:
          alertEvent.alert_rules?.find((rule) => rule.operator === 'lessThan')
            ?.value ?? null,
      },
    };
  }

  private getAlertLevel(sourceLevel: string | null): number {
    const level = Number.parseInt(sourceLevel || '0', 10);
    if (level >= 2) {
      return 2; // Critical
    }
    if (level === 1) {
      return 1; // Major
    }
    return 0; // Notification
  }

  private encodeDeviceSn(deviceId: string): string {
    return encodeDeviceSn(CicDeviceCategory.CONFINED_SPACE, deviceId);
  }
}
