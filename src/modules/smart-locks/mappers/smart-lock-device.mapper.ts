import { Injectable } from '@nestjs/common';
import { McpDeviceMapper } from '../../mcp/interfaces/mcp-device-mapper.interface';
import {
  McpDevice,
  McpDeviceDelete,
  McpDeviceUpdate,
} from '../../mcp/interfaces/mcp-device.interface';
import { SmartLockDeviceInfo } from '../entities/smart_lock_device_info.entity';
import {
  DeviceStatus,
  LocationType,
  mapLockTypeToNumber,
} from '../constants/hardware-platforms.const';
import { CicDeviceCategory } from '../../mcp/enums/device-category.enum';
import { encodeDeviceSn } from '../../device/device.utils';
import { CompanyService } from '../../company/services/company.service';

@Injectable()
export class SmartLockDeviceMapper implements McpDeviceMapper<
  SmartLockDeviceInfo[] | SmartLockDeviceInfo
> {
  constructor(private readonly companyService: CompanyService) {}
  async toCreate(
    source: SmartLockDeviceInfo[] | SmartLockDeviceInfo,
  ): Promise<McpDevice[]> {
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
    source: SmartLockDeviceInfo[] | SmartLockDeviceInfo,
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
    source: SmartLockDeviceInfo[] | SmartLockDeviceInfo,
  ): Promise<McpDeviceDelete[]> {
    const devices = Array.isArray(source) ? source : [source];
    const companyCodes = devices.map((device) => device.company_code);
    const companyMapping =
      await this.companyService.findAndMapCompanyCodeWithCicSiteId(
        companyCodes,
      );
    return devices.map((device) => ({
      category4S: CicDeviceCategory.LOCK_KEY,
      siteId:
        companyMapping[device.company_code]?.siteId || device.company_code,
      cicSiteId: companyMapping[device.company_code]?.cicSiteId,
      deviceSn: encodeDeviceSn(CicDeviceCategory.LOCK_KEY, device.id),
    }));
  }

  private mapDevice(
    device: SmartLockDeviceInfo,
    mapping?: { siteId: string; cicSiteId?: number },
  ): McpDevice {
    const deviceSn = encodeDeviceSn(CicDeviceCategory.LOCK_KEY, device.id);
    const lockType = mapLockTypeToNumber(device.type);
    const blnState = device.lock_status
      ? DeviceStatus.IDLE
      : DeviceStatus.DISABLED;
    const locationType = (device.loc_type || LocationType.GPS) as LocationType;
    const siteId = mapping?.siteId || device.company_code;

    return {
      category4S: CicDeviceCategory.LOCK_KEY,
      siteId,
      cicSiteId: mapping?.cicSiteId,
      deviceSn,
      pushAt: new Date().toISOString(),
      deviceProperties: {
        deviceSn,
        deviceName: device.name,
        lockType,
        blnState,
        locationType,
        longitude:
          device.longitude !== undefined
            ? device.longitude.toString()
            : undefined,
        latitude:
          device.latitude !== undefined
            ? device.latitude.toString()
            : undefined,
        description: device.description,
      },
    };
  }
}
