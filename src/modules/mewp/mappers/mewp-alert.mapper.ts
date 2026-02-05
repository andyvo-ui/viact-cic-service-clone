import { Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import MewpAlert from '../entities/mewp-alert.entity';
import MewpDevice from '../entities/mewp-device.entity';
import { McpAlertMapper } from '../../mcp/interfaces/mcp-alert-mapper.interface';
import {
  McpAlert,
  McpAlertUpdate,
} from '../../mcp/interfaces/mcp-alert.interface';
import { CicDeviceCategory } from '../../mcp/enums/device-category.enum';
import { encodeDeviceSn } from '../../device/device.utils';
import { CompanyService } from '../../company/services/company.service';
import { McpAlertMessage } from '../../mcp/interfaces/mcp-alert-message.interface';

@Injectable()
export class MewpAlertMapper implements McpAlertMapper<
  MewpAlert[] | MewpAlert
> {
  private readonly logger = new Logger(MewpAlertMapper.name);

  constructor(
    @InjectModel(MewpDevice)
    private readonly mewpDeviceRepository: typeof MewpDevice,
    private readonly companyService: CompanyService,
  ) {}

  async toAlert(source: MewpAlert[] | MewpAlert): Promise<McpAlert[]> {
    const alerts = Array.isArray(source) ? source : [source];

    const deviceIds = alerts.map((a) => a.mewp_id);
    const devices = await this.getDevicesByIds(deviceIds);

    const companyCodes = Object.values(devices).map(
      (device) => device.company_code,
    );
    const companyMapping =
      await this.companyService.findAndMapCompanyCodeWithCicSiteId(
        companyCodes,
      );

    const mappedAlerts = alerts
      .map((alert) => {
        const device = devices[alert.mewp_id];
        if (!device) {
          this.logger.warn(
            `toAlert: Device not found for alert ${alert.id} (mewp_id: ${alert.mewp_id})`,
          );
          return null;
        }

        return this.mapAlertToMcpAlert(alert, device, companyMapping);
      })
      .filter((mcpAlert): mcpAlert is McpAlert => mcpAlert !== null);

    if (mappedAlerts.length === 0 && alerts.length > 0) {
      this.logger.warn(
        `toAlert: No alerts mapped successfully from ${alerts.length} input alert(s) - all devices may be missing`,
      );
    }

    return mappedAlerts;
  }

  async toAlertUpdate(
    source: MewpAlert[] | MewpAlert,
  ): Promise<McpAlertUpdate[]> {
    const alerts = await this.toAlert(source);
    return alerts.map((alert) => {
      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      const { pushAt, ...rest } = alert;
      return rest;
    });
  }

  private async getDevicesByIds(
    deviceIds: string[],
  ): Promise<Record<string, MewpDevice>> {
    if (deviceIds.length === 0) return {};

    const devices = await this.mewpDeviceRepository.findAll({
      where: {
        id: deviceIds,
      },
    });

    return devices.reduce(
      (acc, device) => {
        acc[device.id] = device;
        return acc;
      },
      {} as Record<string, MewpDevice>,
    );
  }

  private mapAlertToMcpAlert(
    alert: MewpAlert,
    device: MewpDevice,
    companyMapping: { [key: string]: { siteId: string; cicSiteId?: number } },
  ): McpAlert {
    const companyCode = alert.company_code || device.company_code;
    const mapping = companyMapping[companyCode];
    const siteId = mapping?.siteId || companyCode;
    const cicSiteId = mapping?.cicSiteId;
    const deviceSn = encodeDeviceSn(
      CicDeviceCategory.MEWP,
      alert.device_id || device.device_id,
    );

    // Build alert message object
    // message is English by default, other languages default to "N/A"
    const alertMessage: McpAlertMessage = {
      'en-HK': alert.message || 'N/A',
      'zh-HK': 'N/A',
      'zh-CN': 'N/A',
    };

    // Build notify recipient object if available
    const additionalProperties: {
      notifyRecipient?: { name: string; phone: string };
    } = {};
    if (alert.notify_recipient_name || alert.notify_recipient_phone) {
      additionalProperties.notifyRecipient = {
        name: alert.notify_recipient_name || 'N/A',
        phone: alert.notify_recipient_phone || 'N/A',
      };
    } else {
      // Default to N/A if not available
      additionalProperties.notifyRecipient = {
        name: 'N/A',
        phone: 'N/A',
      };
    }

    // Convert timestamp to Date if it's a string (from JSON parsing)
    let alertTime: Date;
    if (alert.timestamp instanceof Date) {
      alertTime = alert.timestamp;
    } else if (typeof alert.timestamp === 'string') {
      alertTime = new Date(alert.timestamp);
    } else {
      alertTime = new Date();
    }

    return {
      category4S: CicDeviceCategory.MEWP,
      siteId,
      cicSiteId,
      deviceSn,
      pushAt: new Date().toISOString(),
      alertProperties: {
        alertId: alert.id,
        alertType: alert.type,
        alertLevel: alert.level,
        alertStatus: alert.status,
        alertMessage,
        alertTime: alertTime.toISOString(),
      },
      additionalProperties,
    };
  }
}
