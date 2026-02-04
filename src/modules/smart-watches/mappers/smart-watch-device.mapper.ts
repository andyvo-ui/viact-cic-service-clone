import { Injectable } from '@nestjs/common';
import { McpDeviceMapper } from '../../mcp/interfaces/mcp-device-mapper.interface';
import {
  McpDeviceDelete,
  McpDeviceUpdate,
} from '../../mcp/interfaces/mcp-device.interface';
import {
  McpSmartMonitoringDevice,
  McpSmartMonitoringDeviceDelete,
  McpSmartMonitoringDeviceUpdate,
} from '../interfaces/mcp-smart-monitoring-device.interface';
import { SmartWatch } from '../entities/smart_watch.entity';
import { CicDeviceCategory } from '../../mcp/enums/device-category.enum';
import { encodeDeviceSn } from '../../device/device.utils';
import { CompanyService } from '../../company/services/company.service';

@Injectable()
export class SmartWatchDeviceMapper implements McpDeviceMapper<
  SmartWatch[] | SmartWatch
> {
  constructor(private readonly companyService: CompanyService) {}

  async toCreate(
    source: SmartWatch[] | SmartWatch,
  ): Promise<McpSmartMonitoringDevice[]> {
    const devices = Array.isArray(source) ? source : [source];
    const companyCodes = devices.map((device) => device.company_code);
    const companyMapping =
      await this.companyService.findAndMapCompanyCodeWithCicSiteId(
        companyCodes,
      );
    return devices.map((device) =>
      this.mapDevice(device, companyMapping[device.company_code]),
    );
  }

  async toUpdate(
    source: SmartWatch[] | SmartWatch,
  ): Promise<McpDeviceUpdate[]> {
    const devices = Array.isArray(source) ? source : [source];
    const companyCodes = devices.map((device) => device.company_code);
    const companyMapping =
      await this.companyService.findAndMapCompanyCodeWithCicSiteId(
        companyCodes,
      );
    return devices.map(
      (device) =>
        this.mapDevice(
          device,
          companyMapping[device.company_code],
        ) as McpSmartMonitoringDeviceUpdate,
    );
  }

  async toDelete(
    source: SmartWatch[] | SmartWatch,
  ): Promise<McpDeviceDelete[]> {
    const devices = Array.isArray(source) ? source : [source];
    const companyCodes = devices.map((device) => device.company_code);
    const companyMapping =
      await this.companyService.findAndMapCompanyCodeWithCicSiteId(
        companyCodes,
      );
    return devices.map(
      (device) =>
        ({
          category4S: CicDeviceCategory.SMART_MONITORING_DEVICE,
          siteId:
            companyMapping[device.company_code]?.siteId || device.company_code,
          cicSiteId: companyMapping[device.company_code]?.cicSiteId,
          deviceSn: encodeDeviceSn(
            CicDeviceCategory.SMART_MONITORING_DEVICE,
            device.id,
          ),
        }) as McpSmartMonitoringDeviceDelete,
    );
  }

  private mapDevice(
    device: SmartWatch,
    mapping?: { siteId: string; cicSiteId?: number },
  ): McpSmartMonitoringDevice {
    const deviceSn = encodeDeviceSn(
      CicDeviceCategory.SMART_MONITORING_DEVICE,
      device.id,
    );
    const siteId = mapping?.siteId || device.company_code;

    return {
      category4S: CicDeviceCategory.SMART_MONITORING_DEVICE,
      siteId,
      cicSiteId: mapping?.cicSiteId,
      pushAt: new Date(device.updated_at).toISOString(),
      deviceProperties: {
        deviceSn,
        deviceName: device.name,
      },
      worker: {
        workerId: this.normalizeWorkerField(device.worker?.id),
        workerName: this.normalizeWorkerField(device.worker?.name),
        phone: this.normalizeWorkerField(device.worker?.phone),
      },
      additionalProperties: {
        remark:
          device.description && device.description.trim().length > 0
            ? device.description
            : 'N/A',
      },
    };
  }

  private normalizeWorkerField(value?: string): string {
    if (!value) {
      return 'N/A';
    }
    const trimmed = value.trim();
    return trimmed.length > 0 ? trimmed : 'N/A';
  }
}
