import { Injectable } from '@nestjs/common';
import { McpDeviceMapper } from '../../mcp/interfaces/mcp-device-mapper.interface';
import {
  McpDevice,
  McpDeviceDelete,
  McpDeviceUpdate,
} from '../../mcp/interfaces/mcp-device.interface';
import ScaffoldDevice from '../entities/scaffold-device.entity';
import { CicDeviceCategory } from '../../mcp/enums/device-category.enum';
import { encodeDeviceSn } from '../../device/device.utils';
import { CompanyService } from '../../company/services/company.service';
import { ScaffoldDeviceType } from '../enums/ScaffoldDeviceType';

@Injectable()
export class ScaffoldDeviceMapper implements McpDeviceMapper<
  ScaffoldDevice[] | ScaffoldDevice
> {
  constructor(private readonly companyService: CompanyService) {}

  async toCreate(
    source: ScaffoldDevice[] | ScaffoldDevice,
  ): Promise<McpDevice[]> {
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
    source: ScaffoldDevice[] | ScaffoldDevice,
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
    source: ScaffoldDevice[] | ScaffoldDevice,
  ): Promise<McpDeviceDelete[]> {
    const devices = Array.isArray(source) ? source : [source];
    const companyCodes = devices.map((device) => device.company_code);
    const companyMapping =
      await this.companyService.findAndMapCompanyCodeWithCicSiteId(
        companyCodes,
      );
    return devices.map((device) => ({
      category4S: CicDeviceCategory.SCAFFOLD_COUPLER,
      siteId:
        companyMapping[device.company_code]?.siteId || device.company_code,
      cicSiteId: companyMapping[device.company_code]?.cicSiteId,
      deviceSn: encodeDeviceSn(
        CicDeviceCategory.SCAFFOLD_COUPLER,
        device.device_id,
      ),
    }));
  }

  private mapDevice(
    device: ScaffoldDevice,
    mapping?: { siteId: string; cicSiteId?: number },
  ): McpDevice {
    const deviceSn = encodeDeviceSn(
      CicDeviceCategory.SCAFFOLD_COUPLER,
      device.device_id,
    );
    const siteId = mapping?.siteId || device.company_code;

    // deviceType: Map from device properties
    // According to docs: 1-兩分, 2-七仔, 3-吊繩
    // Currently no mapping available, default to UNKNOWN (0)
    // TODO: Implement mapping logic when device type information becomes available
    const deviceType = this.mapToDeviceType(device);

    // direction: Not available in entity
    // Entity has location field but it's not the same as direction
    // Default to "N/A"
    const direction = 'N/A';

    // expirationTime: Not available in entity
    // last_data_timestamp is only the last update time from events, not expiration time
    // Default to "1970-01-01T00:00:00Z"
    const expirationTime = '1970-01-01T00:00:00Z';

    // deviceName is required and cannot be empty
    // Default to "N/A" if empty
    const deviceName = device.name?.trim() || 'N/A';

    return {
      category4S: CicDeviceCategory.SCAFFOLD_COUPLER,
      siteId,
      cicSiteId: mapping?.cicSiteId,
      deviceSn,
      // pushAt: According to CIC docs, in Pull API context, pushAt should be the time when data was last updated
      // For digitalized-tracking-system: updated_at → pushAt, created_at → createTime
      // For scaffold: use updated_at (last update time) as pushAt
      // Fallback to created_at if updated_at is not available
      pushAt: device.updated_at
        ? new Date(device.updated_at).toISOString()
        : device.created_at
          ? new Date(device.created_at).toISOString()
          : new Date().toISOString(),
      deviceProperties: {
        deviceSn,
        deviceName,
        expirationTime,
        deviceType,
        direction,
      },
      additionalProperties: {
        locationDesc: device.location?.trim() || 'N/A',
        remark: 'N/A',
      },
    };
  }

  /**
   * Map device properties to ScaffoldDeviceType
   * Currently returns UNKNOWN (0) as no mapping logic is available
   * TODO: Implement mapping when device type information becomes available
   * Possible sources: device.status, device.category, or a new field in entity
   *
   * @param _device ScaffoldDevice entity (prefixed with _ as it's intentionally unused for now)
   * @returns ScaffoldDeviceType enum value
   */
  private mapToDeviceType(_device: ScaffoldDevice): ScaffoldDeviceType {
    // TODO: Implement mapping logic
    // Example: if (_device.someField === 'value') return ScaffoldDeviceType.LIANG_FEN;
    return ScaffoldDeviceType.UNKNOWN;
  }
}
