import { Injectable } from '@nestjs/common';
import { Monitor } from '../entities/monitor.entity';
import { McpDeviceMapper } from '../../mcp/interfaces/mcp-device-mapper.interface';
import {
  McpDevice,
  McpDeviceDelete,
  McpDeviceUpdate,
} from '../../mcp/interfaces/mcp-device.interface';
import { CompanyService } from 'src/modules/company/services/company.service';
import { CompanySettingService } from 'src/modules/company/services/company-setting.service';
import { encodeDeviceSn } from 'src/modules/device/device.utils';
import { getCategory4SFromEnginesWithSubEngines } from '../constants';

interface SubEnginesByCompany {
  [companyCode: string]: {
    towerCraneSubEngines: string[];
    dlSubEngines: string[];
  };
}

@Injectable()
export class AiCameraDeviceMapper implements McpDeviceMapper<
  Monitor[] | Monitor
> {
  constructor(
    private readonly companyService: CompanyService,
    private readonly companySettingService: CompanySettingService,
  ) {}

  async toCreate(source: Monitor[] | Monitor): Promise<McpDevice[]> {
    const monitors = Array.isArray(source) ? source : [source];
    const companyCodes = monitors.map((monitor) => monitor.company_code);
    const subEngines = await this.loadSubEnginesByCompany(monitors);
    const companyMapping =
      await this.companyService.findAndMapCompanyCodeWithCicSiteId(
        companyCodes,
      );

    return monitors.map((monitor) =>
      this.mapDeviceToMcpDevice(monitor, companyMapping, subEngines),
    );
  }

  async toUpdate(source: Monitor[] | Monitor): Promise<McpDeviceUpdate[]> {
    const monitors = Array.isArray(source) ? source : [source];
    const subEngines = await this.loadSubEnginesByCompany(monitors);
    const companyMapping =
      await this.companyService.findAndMapCompanyCodeWithCicSiteId(
        monitors.map((m) => m.company_code),
      );

    return monitors.map((monitor) =>
      this.mapDeviceToMcpDevice(monitor, companyMapping, subEngines),
    );
  }

  async toDelete(source: Monitor[] | Monitor): Promise<McpDeviceDelete[]> {
    const monitors = Array.isArray(source) ? source : [source];
    const subEngines = await this.loadSubEnginesByCompany(monitors);
    const companyMapping =
      await this.companyService.findAndMapCompanyCodeWithCicSiteId(
        monitors.map((m) => m.company_code),
      );

    return monitors.map((monitor) => {
      const category4S = getCategory4SFromEnginesWithSubEngines(
        monitor.engines,
        subEngines[monitor.company_code]?.towerCraneSubEngines ?? [],
        subEngines[monitor.company_code]?.dlSubEngines ?? [],
      );
      return {
        category4S,
        siteId: monitor.company_code,
        cicSiteId: companyMapping[monitor.company_code]?.cicSiteId,
        deviceSn: encodeDeviceSn(category4S, monitor.id),
      };
    });
  }

  private async loadSubEnginesByCompany(
    monitors: Monitor[],
  ): Promise<SubEnginesByCompany> {
    const companyCodes = [...new Set(monitors.map((m) => m.company_code))];
    const result: SubEnginesByCompany = {};
    await Promise.all(
      companyCodes.map(async (companyCode) => {
        const [towerCraneSubEngines, dlSubEngines] = await Promise.all([
          this.companySettingService.getCameraAISubEngines(
            'XPC',
            'danger-zone-tower-crane',
          ),
          this.companySettingService.getCameraAISubEngines(
            'XPC',
            'danger-zone-dl',
          ),
        ]);
        result[companyCode] = { towerCraneSubEngines, dlSubEngines };
      }),
    );
    return result;
  }

  private mapDeviceToMcpDevice(
    device: Monitor,
    companyMapping: { [key: string]: { siteId: string; cicSiteId?: number } },
    subEngines: SubEnginesByCompany,
  ): McpDevice {
    const siteId = device.company_code;
    const cicSiteId = companyMapping[siteId]?.cicSiteId;
    const { towerCraneSubEngines, dlSubEngines } = subEngines[siteId] ?? {
      towerCraneSubEngines: [],
      dlSubEngines: [],
    };
    const category4S = getCategory4SFromEnginesWithSubEngines(
      device.engines,
      towerCraneSubEngines,
      dlSubEngines,
    );
    const deviceSn = encodeDeviceSn(category4S, device.id);

    return {
      category4S,
      siteId,
      cicSiteId,
      pushAt: new Date(device.updated_at ?? new Date()).toISOString(),
      deviceProperties: {
        deviceSn,
        deviceName: device.name,
      },
      machineProperties: {
        machineId: 'N/A',
        machineType: 'unknown',
      },
      additionalProperties: {
        remark: device.description || 'N/A',
        streamUrl: device.connection_uri,
        locationDesc: device.location || 'N/A',
      },
    };
  }
}
