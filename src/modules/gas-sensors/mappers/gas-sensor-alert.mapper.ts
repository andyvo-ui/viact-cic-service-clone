import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { McpAlertMapper } from '../../mcp/interfaces/mcp-alert-mapper.interface';
import {
  McpAlert,
  McpAlertUpdate,
} from '../../mcp/interfaces/mcp-alert.interface';
import { McpAlertMessage } from '../../mcp/interfaces/mcp-alert-message.interface';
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
import {
  PushAlertType,
  MESSAGE_TO_ALERT_TYPE,
  ALERT_TYPE_TO_READING_FIELD,
  ALERT_TYPE_TO_MESSAGE,
} from '../dto/push-alert-request.dto';
import moment from 'moment-timezone';

@Injectable()
export class GasSensorAlertMapper
  implements McpAlertMapper<GasMeterAlertEvent[] | GasMeterAlertEvent> {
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
    const eventIds = alertEvents
      .map((alert) => alert.event_id)
      .filter((id): id is string => id !== null && id !== undefined);

    if (eventIds.length === 0) {
      this.logger.warn('No event_ids found in alert events');
      return this.createAlertsWithoutEventData(alertEvents);
    }

    const events = await this.queryClickHouseForEvents(eventIds);
    const eventMap = this.createEventMap(events);

    return alertEvents.map((alert) => {
      const event = alert.event_id ? eventMap.get(alert.event_id) : undefined;
      return event
        ? this.mergeAlertWithEvent(alert, event)
        : this.createAlertWithoutEvent(alert);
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

  private createEventMap(
    events: GasMeterEvent[],
  ): Map<string, GasMeterEvent> {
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

  private createAlertsWithoutEventData(
    alerts: GasMeterAlertEvent[],
  ): GasMeterAlertEventWithDevice[] {
    return alerts.map((alert) => this.createAlertWithoutEvent(alert));
  }

  private createAlertWithoutEvent(
    alert: GasMeterAlertEvent,
  ): GasMeterAlertEventWithDevice {
    return {
      ...alert,
      sn: '',
      date_last_seen_utc: alert.created_at || new Date().toISOString(),
      h2s_reading: null,
      co_reading: null,
      o2_reading: null,
      lel_reading: null,
      ch4_reading: null,
      co2_reading: null,
      pm25_reading: null,
      temperature_reading: null,
      humidity_reading: null,
      ch2o_reading: null,
      latitude: null,
      longitude: null,
    };
  }

  private mapEventToAlert(
    alertEvent: GasMeterAlertEventWithDevice,
    mapping?: { siteId: string; cicSiteId?: number },
  ): McpAlert {
    const deviceSn = this.encodeDeviceSn(alertEvent.sn || '');
    const siteId = mapping?.siteId || alertEvent.company_code || '';
    const alertType = alertEvent.messages[0];
    const alertLevel = this.mapAlertLevel(alertEvent.level);
    const alertMessage = this.convertToMcpAlertMessage(alertType);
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
          'en-HK': alertEvent.alertMessage || alertMessage['en-HK'],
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
        thresholdMax: alertEvent.alert_rules?.find(rule => rule.operator === 'greaterThan')?.value ?? null,
        thresholdMin: alertEvent.alert_rules?.find(rule => rule.operator === 'lessThan')?.value ?? null,
      },
    };
  }

  private mapAlertLevel(sourceLevel: string | null): number {
    const level = Number.parseInt(sourceLevel || '0', 10);
    if (level >= 2) {
      return 2; // Critical
    }
    if (level === 1) {
      return 1; // Major
    }
    return 0; // Notification
  }

  private convertToMcpAlertMessage(
    alertType: string,
  ): McpAlertMessage {
    const messageDto =
      ALERT_TYPE_TO_MESSAGE[alertType] ||
      ALERT_TYPE_TO_MESSAGE[PushAlertType.OTHERS];
    return {
      'en-HK': messageDto['en-HK'],
      'zh-HK': messageDto['zh-HK'],
      'zh-CN': messageDto['zh-CN'],
    };
  }

  private encodeDeviceSn(deviceId: string): string {
    return encodeDeviceSn(CicDeviceCategory.CONFINED_SPACE, deviceId);
  }
}
