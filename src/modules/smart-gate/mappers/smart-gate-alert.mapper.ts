import { Injectable } from '@nestjs/common';
import { McpAlertMapper } from '../../mcp/interfaces/mcp-alert-mapper.interface';
import {
  McpAlert,
  McpAlertUpdate,
} from '../../mcp/interfaces/mcp-alert.interface';
import { getAlertMessageFromSmartGate } from '../constants';
import { CicDeviceCategory } from 'src/modules/mcp/enums/device-category.enum';
import { ISmartGateEventLog } from '../entities/smart-gate-event-log.entity';
import { CompanyService } from 'src/modules/company/services/company.service';
import { encodeDeviceSn } from 'src/modules/device/device.utils';
import moment from 'moment-timezone';

@Injectable()
export class SmartGateAlertMapper implements McpAlertMapper<
  ISmartGateEventLog[] | ISmartGateEventLog
> {
  constructor(private readonly companyService: CompanyService) {}

  async toAlert(
    source: ISmartGateEventLog[] | ISmartGateEventLog,
  ): Promise<McpAlert[]> {
    const eventLogs = Array.isArray(source) ? source : [source];
    const companyCodes = eventLogs.map((eventLog) => eventLog.company_code);
    const companyMapping =
      await this.companyService.findAndMapCompanyCodeWithCicSiteId(
        companyCodes,
      );
    return eventLogs.map((eventLog) =>
      this.mapEventLogToAlert(eventLog, companyMapping),
    );
  }

  async toAlertUpdate(
    source: ISmartGateEventLog[] | ISmartGateEventLog,
  ): Promise<McpAlertUpdate[]> {
    const eventLogs = Array.isArray(source) ? source : [source];
    const companyCodes = eventLogs.map((eventLog) => eventLog.company_code);
    const companyMapping =
      await this.companyService.findAndMapCompanyCodeWithCicSiteId(
        companyCodes,
      );
    return eventLogs.map((eventLog) =>
      this.mapEventLogToAlert(eventLog, companyMapping),
    );
  }

  private mapEventLogToAlert(
    eventLog: ISmartGateEventLog,
    companyMapping: { [key: string]: { siteId: string; cicSiteId?: number } },
  ): McpAlert {
    const siteId = eventLog.company_code;
    const cicSiteId = companyMapping[siteId]?.cicSiteId;
    // we encode device sn with smart-gate category
    const deviceSn = encodeDeviceSn(
      CicDeviceCategory.SMART_GATE,
      eventLog.device_id,
    );
    const alertType = eventLog.inout_type;

    const alertMessage = getAlertMessageFromSmartGate(eventLog);

    const alertStatus = 2; // default is processed
    const alertLevel = 0; // default: Notification

    return {
      // because CIC does not support smart-gate category, we need to set category4S to others
      category4S: CicDeviceCategory.OTHERS,
      siteId,
      cicSiteId,
      deviceSn,
      pushAt: new Date().toISOString(),
      alertProperties: {
        alertId: eventLog.id,
        alertType,
        alertLevel,
        alertStatus,
        alertMessage,
        alertTime: moment(eventLog.event_time).toISOString(),
      },
    };
  }
}
