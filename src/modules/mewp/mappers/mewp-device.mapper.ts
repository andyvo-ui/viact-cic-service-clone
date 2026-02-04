import { Injectable } from '@nestjs/common';
import { McpDeviceMapper } from '../../mcp/interfaces/mcp-device-mapper.interface';
import {
  McpDevice,
  McpDeviceDelete,
  McpDeviceUpdate,
} from '../../mcp/interfaces/mcp-device.interface';
import MewpDevice from '../entities/mewp-device.entity';
import { CicDeviceCategory } from '../../mcp/enums/device-category.enum';
import { encodeDeviceSn } from '../../device/device.utils';
import { CompanyService } from '../../company/services/company.service';

@Injectable()
export class MewpDeviceMapper implements McpDeviceMapper<
  MewpDevice[] | MewpDevice
> {
  constructor(private readonly companyService: CompanyService) {}

  async toCreate(source: MewpDevice[] | MewpDevice): Promise<McpDevice[]> {
    const devices = Array.isArray(source) ? source : [source];
    const companyCodes = devices.map((device) => device.company_code);
    const companyMapping =
      await this.companyService.findAndMapCompanyCodeWithCicSiteId(
        companyCodes,
      );
    return devices.map((device) => {
      const mapped = this.mapDevice(
        device,
        companyMapping[device.company_code],
      );
      // Remove deviceSn from top level, keep it only in deviceProperties
      // According to docs: deviceSn should only be in deviceProperties, not at top level
      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      const { deviceSn, ...rest } = mapped;
      return rest as McpDevice;
    });
  }

  async toUpdate(
    source: MewpDevice[] | MewpDevice,
  ): Promise<McpDeviceUpdate[]> {
    const devices = Array.isArray(source) ? source : [source];
    const companyCodes = devices.map((device) => device.company_code);
    const companyMapping =
      await this.companyService.findAndMapCompanyCodeWithCicSiteId(
        companyCodes,
      );
    return devices.map((device) => {
      const mapped = this.mapDevice(
        device,
        companyMapping[device.company_code],
      );
      // Remove deviceSn from top level, keep it only in deviceProperties
      // According to docs: deviceSn should only be in deviceProperties, not at top level
      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      const { deviceSn, ...rest } = mapped;
      return rest as McpDeviceUpdate;
    });
  }

  async toDelete(
    source: MewpDevice[] | MewpDevice,
  ): Promise<McpDeviceDelete[]> {
    const devices = Array.isArray(source) ? source : [source];
    const companyCodes = devices.map((device) => device.company_code);
    const companyMapping =
      await this.companyService.findAndMapCompanyCodeWithCicSiteId(
        companyCodes,
      );
    return devices.map((device) => ({
      category4S: CicDeviceCategory.MEWP,
      siteId:
        companyMapping[device.company_code]?.siteId || device.company_code,
      cicSiteId: companyMapping[device.company_code]?.cicSiteId,
      deviceSn: encodeDeviceSn(CicDeviceCategory.MEWP, device.device_id),
    }));
  }

  private mapDevice(
    device: MewpDevice,
    mapping?: { siteId: string; cicSiteId?: number },
  ): McpDevice {
    const deviceSn = encodeDeviceSn(CicDeviceCategory.MEWP, device.device_id);
    const siteId = mapping?.siteId || device.company_code;

    // deviceName is required and cannot be empty
    // Default to "N/A" if empty
    const deviceName = device.name?.trim() || 'N/A';

    // remark from entity, default to "N/A" if not available
    const remark = device.remark?.trim() || 'N/A';

    return {
      category4S: CicDeviceCategory.MEWP,
      siteId,
      cicSiteId: mapping?.cicSiteId,
      deviceSn,
      pushAt: device.updated_at
        ? new Date(device.updated_at).toISOString()
        : device.created_at
          ? new Date(device.created_at).toISOString()
          : new Date().toISOString(),
      deviceProperties: {
        deviceSn,
        deviceName,
      },
      additionalProperties: {
        remark,
      },
    };
  }
}
