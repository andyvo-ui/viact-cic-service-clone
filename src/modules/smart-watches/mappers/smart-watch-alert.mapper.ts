import { Injectable } from '@nestjs/common';
import { McpAlertMapper } from '../../mcp/interfaces/mcp-alert-mapper.interface';
import {
  McpAlert,
  McpAlertUpdate,
} from '../../mcp/interfaces/mcp-alert.interface';
import { SmartWatchEvent } from '../entities/smart-watch-event.interface';
import {
  AlertType,
  mapEventTypeToAlertType,
} from '../constants/alert-type.constant';
import {
  ALERT_MESSAGE_MAP,
  DEFAULT_ALERT_MESSAGE,
} from '../constants/alert-message.constant';
import { CicDeviceCategory } from '../../mcp/enums/device-category.enum';
import { encodeDeviceSn } from '../../device/device.utils';
import { CompanyService } from '../../company/services/company.service';
import { AlertStatus } from '../../mcp/enums/alert-status.enum';
import moment from 'moment-timezone';

@Injectable()
export class SmartWatchAlertMapper implements McpAlertMapper<
  SmartWatchEvent[] | SmartWatchEvent
> {
  constructor(private readonly companyService: CompanyService) {}

  async toAlert(
    source: SmartWatchEvent[] | SmartWatchEvent,
  ): Promise<McpAlert[]> {
    const events = Array.isArray(source) ? source : [source];
    const companyCodes = events.map((event) => event.company_code);
    const companyMapping =
      await this.companyService.findAndMapCompanyCodeWithCicSiteId(
        companyCodes,
      );
    return events.map((event) =>
      this.mapEventToAlert(event, companyMapping[event.company_code]),
    );
  }

  async toAlertUpdate(
    source: SmartWatchEvent[] | SmartWatchEvent,
  ): Promise<McpAlertUpdate[]> {
    const events = Array.isArray(source) ? source : [source];
    const companyCodes = events.map((event) => event.company_code);
    const companyMapping =
      await this.companyService.findAndMapCompanyCodeWithCicSiteId(
        companyCodes,
      );
    return events.map((event) =>
      this.mapEventToAlert(event, companyMapping[event.company_code]),
    );
  }

  private mapEventToAlert(
    event: SmartWatchEvent,
    mapping?: { siteId: string; cicSiteId?: number },
  ): McpAlert {
    const alertType = mapEventTypeToAlertType(event.event || '');
    const alertMessage = ALERT_MESSAGE_MAP[alertType] || DEFAULT_ALERT_MESSAGE;
    const deviceSn = encodeDeviceSn(
      CicDeviceCategory.SMART_MONITORING_DEVICE,
      event.sn,
    );
    const siteId = mapping?.siteId || event.company_code;

    return {
      category4S: CicDeviceCategory.SMART_MONITORING_DEVICE,
      siteId,
      cicSiteId: mapping?.cicSiteId,
      deviceSn,
      pushAt: new Date().toISOString(),
      alertProperties: {
        alertId: event.id,
        alertType: alertType.toString(),
        alertLevel: this.getAlertLevel(alertType),
        alertStatus: AlertStatus.UNPROCESSED,
        alertMessage,
        alertTime: moment(event.timestamp).toISOString(),
      },
      additionalProperties: {
        latitude: event.latitude,
        longitude: event.longitude,
        battery: event.battery,
        heartRate: event.heart_rate,
        temperature: event.temperature,
        bloodOxygen: event.blood_oxygen,
        bloodPressureSystolic: event.blood_pressure_systolic,
        bloodPressureDiastolic: event.blood_pressure_diastolic,
        stepCount: event.step_count,
        calorie: event.calorie,
        distanceTravel: event.distance_travel,
        mode: event.mode,
        rssi: event.rssi,
      },
    };
  }

  private getAlertLevel(alertType: AlertType): number {
    switch (alertType) {
      case AlertType.ABNORMAL_BLOOD_PRESSURE:
      case AlertType.ABNORMAL_BODY_TEMPERATURE:
      case AlertType.ABNORMAL_HEARTBEAT:
      case AlertType.FALL_DETECTION:
      case AlertType.SOS:
        return 2; // critical
      case AlertType.STANDSTILL_IDLING:
      case AlertType.WORKER_MISSING:
      case AlertType.RESTRICTED_AREA_INTRUSION:
        return 1; // major
      default:
        return 0; // notification
    }
  }
}
