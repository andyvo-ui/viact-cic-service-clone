import { Injectable } from '@nestjs/common';
import { McpAlertMapper } from '../../mcp/interfaces/mcp-alert-mapper.interface';
import {
  McpAlert,
  McpAlertUpdate,
} from '../../mcp/interfaces/mcp-alert.interface';
import { SmartLockAlertEvent } from '../entities/smart-lock-alert-event.interface';
import {
  getAlertLevel,
  getAlertMessage,
  mapAlarmTypeToAlertType,
} from '../constants/alert-type.constant';
import { CicDeviceCategory } from '../../mcp/enums/device-category.enum';
import { encodeDeviceSn } from '../../device/device.utils';
import { CompanyService } from '../../company/services/company.service';
import { AlertStatus } from 'src/modules/mcp/enums/alert-status.enum';
import moment from 'moment-timezone';

@Injectable()
export class SmartLockAlertMapper implements McpAlertMapper<
  SmartLockAlertEvent[] | SmartLockAlertEvent
> {
  constructor(private readonly companyService: CompanyService) {}

  async toAlert(
    source: SmartLockAlertEvent[] | SmartLockAlertEvent,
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
    source: SmartLockAlertEvent[] | SmartLockAlertEvent,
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
    event: SmartLockAlertEvent,
    mapping?: { siteId: string; cicSiteId?: number },
  ): McpAlert {
    const deviceSn = encodeDeviceSn(
      CicDeviceCategory.LOCK_KEY,
      event.asset_id ?? '',
    );
    const siteId = mapping?.siteId || event.company_code;
    const alertType = mapAlarmTypeToAlertType(event.alarm_type);
    const alertLevel = getAlertLevel(alertType);
    const alertStatus = AlertStatus.PROCESSED;
    const alertMessage = getAlertMessage(alertType);

    return {
      category4S: CicDeviceCategory.LOCK_KEY,
      siteId,
      cicSiteId: mapping?.cicSiteId,
      deviceSn,
      pushAt: new Date().toISOString(),
      alertProperties: {
        alertId: event.id,
        alertType: alertType.toString(),
        alertLevel,
        alertStatus,
        alertMessage,
        alertTime: moment(event.datetime).toISOString(),
      },
      additionalProperties: {
        gatewayId: event.gateway_id,
        longitude: event.longitude,
        latitude: event.latitude,
        speed: event.speed,
        mileage: event.mileage,
        cells: event.cells,
        description: event.describe,
        fileIndex: event.file_index,
      },
    };
  }
}
