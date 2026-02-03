import { Injectable } from '@nestjs/common';
import { McpAlertMapper } from '../../mcp/interfaces/mcp-alert-mapper.interface';
import {
  McpAlert,
  McpAlertUpdate,
} from '../../mcp/interfaces/mcp-alert.interface';
import { SmartWatchEventAlert } from '../entities/smart-watch-event.interface';
import { CicDeviceCategory } from '../../mcp/enums/device-category.enum';
import { encodeDeviceSn } from '../../device/device.utils';
import { CompanyService } from '../../company/services/company.service';
import { AlertStatus } from '../../mcp/enums/alert-status.enum';
import moment from 'moment-timezone';
import { SMART_WATCH_MESSAGE_TO_CMP_ALERT_TYPE } from '../constants/alert-type.constant';
import { getAlertMessage } from '../constants/alert-message.constant';

@Injectable()
export class SmartWatchAlertMapper implements McpAlertMapper<
  SmartWatchEventAlert[] | SmartWatchEventAlert
> {
  constructor(private readonly companyService: CompanyService) {}

  async toAlert(
    source: SmartWatchEventAlert[] | SmartWatchEventAlert,
  ): Promise<McpAlert[]> {
    const events = Array.isArray(source) ? source : [source];
    const companyCodes = events.map((event) => event.company_code);
    const companyMapping =
      await this.companyService.findAndMapCompanyCodeWithCicSiteId(
        companyCodes,
      );
    return events.map((event) =>
      this.mapToCMPAlert(event, companyMapping[event.company_code]),
    );
  }

  async toAlertUpdate(
    source: SmartWatchEventAlert[] | SmartWatchEventAlert,
  ): Promise<McpAlertUpdate[]> {
    const events = Array.isArray(source) ? source : [source];
    const companyCodes = events.map((event) => event.company_code);
    const companyMapping =
      await this.companyService.findAndMapCompanyCodeWithCicSiteId(
        companyCodes,
      );
    return events.map((event) =>
      this.mapToCMPAlert(event, companyMapping[event.company_code]),
    );
  }

  private mapToCMPAlert(
    event: SmartWatchEventAlert,
    mapping?: { siteId: string; cicSiteId?: number },
  ): McpAlert {
    const alertType =
      SMART_WATCH_MESSAGE_TO_CMP_ALERT_TYPE[event.event_types[0]];
    const alertMessage = getAlertMessage(alertType);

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
        alertType,
        alertLevel: event.alert_level || 0,
        alertStatus: AlertStatus.UNPROCESSED,
        alertMessage,
        alertTime: moment(
          event.trigger_time,
          'YYYY-MM-DD HH:mm:ss',
        ).toISOString(),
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
}
