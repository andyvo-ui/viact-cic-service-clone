import { Injectable } from '@nestjs/common';
import { McpDeviceMapper } from '../../mcp/interfaces/mcp-device-mapper.interface';
import {
  McpDevice,
  McpDeviceDelete,
  McpDeviceUpdate,
} from '../../mcp/interfaces/mcp-device.interface';
import { SmartWatch } from '../entities/smart_watch.entity';
import { CicDeviceCategory } from '../../mcp/enums/device-category.enum';
import { encodeDeviceSn } from '../../device/device.utils';
import { CompanyService } from '../../company/services/company.service';

@Injectable()
export class SmartWatchDeviceMapper implements McpDeviceMapper<
  SmartWatch[] | SmartWatch
> {
  constructor(private readonly companyService: CompanyService) { }

  async toCreate(source: SmartWatch[] | SmartWatch): Promise<McpDevice[]> {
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
        ) as McpDeviceUpdate,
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
    return devices.map((device) => ({
      category4S: CicDeviceCategory.SMART_MONITORING_DEVICE,
      siteId:
        companyMapping[device.company_code]?.siteId || device.company_code,
      cicSiteId: companyMapping[device.company_code]?.cicSiteId,
      deviceSn: encodeDeviceSn(
        CicDeviceCategory.SMART_MONITORING_DEVICE,
        device.id,
      ),
    }));
  }

  private mapDevice(
    device: SmartWatch,
    mapping?: { siteId: string; cicSiteId?: number },
  ): McpDevice {
    const deviceSn = encodeDeviceSn(
      CicDeviceCategory.SMART_MONITORING_DEVICE,
      device.id,
    );
    const siteId = mapping?.siteId || device.company_code;

    return {
      category4S: CicDeviceCategory.SMART_MONITORING_DEVICE,
      siteId,
      cicSiteId: mapping?.cicSiteId,
      pushAt: new Date().toISOString(),
      deviceProperties: {
        deviceSn,
        deviceName: device.name,
      },
      worker: {
        workerId: device.worker?.id ?? 'N/A',
        workerName: device.worker?.name ?? 'N/A',
        phone: device.worker?.phone ?? 'N/A',
      },
    };
  }
}
