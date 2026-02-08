import { Injectable } from '@nestjs/common';
import Detection from '../entities/detection.entity';
import { McpAlertMapper } from '../../mcp/interfaces/mcp-alert-mapper.interface';
import {
  McpAlert,
  McpAlertMedia,
  McpAlertUpdate,
} from '../../mcp/interfaces/mcp-alert.interface';
import {
  getCategory4SFromEnginesWithSubEngines,
  getAlertMessageFromEngine,
  getAlertTypeCodeFromEngine,
} from '../constants';
import { CompanyService } from 'src/modules/company/services/company.service';
import { CompanySettingService } from 'src/modules/company/services/company-setting.service';
import { McpAlertMessage } from 'src/modules/mcp/interfaces/mcp-alert-message.interface';
import { encodeDeviceSn } from 'src/modules/device/device.utils';
import moment from 'moment-timezone';
import { CicDeviceCategory } from '../../mcp/enums/device-category.enum';

interface SubEnginesByCompany {
  [companyCode: string]: {
    towerCraneSubEngines: string[];
    dlSubEngines: string[];
  };
}

@Injectable()
export class AiCameraAlertMapper implements McpAlertMapper<
  Detection[] | Detection
> {
  constructor(
    private readonly companyService: CompanyService,
    private readonly companySettingService: CompanySettingService,
  ) {}

  async toAlert(source: Detection[] | Detection): Promise<McpAlert[]> {
    const detections = Array.isArray(source) ? source : [source];
    const companyCodes = detections
      .map((eventLog) => eventLog.monitor?.company_code)
      .filter((companyCode) => companyCode !== undefined);
    const [companyMapping, subEngines] = await Promise.all([
      this.companyService.findAndMapCompanyCodeWithCicSiteId(companyCodes),
      this.loadSubEnginesByCompanyCodes(companyCodes),
    ]);
    return detections.map((detection) =>
      this.mapDetectionToAlert(detection, companyMapping, subEngines),
    );
  }

  async toAlertMedia(
    source: Detection[] | Detection,
  ): Promise<McpAlertMedia[]> {
    const detections = Array.isArray(source) ? source : [source];
    const companyCodes = [
      ...new Set(
        detections
          .map((eventLog) => eventLog.monitor?.company_code)
          .filter((companyCode) => companyCode !== undefined),
      ),
    ];
    const [companyMapping, subEngines] = await Promise.all([
      this.companyService.findAndMapCompanyCodeWithCicSiteId(companyCodes),
      this.loadSubEnginesByCompanyCodes(companyCodes),
    ]);

    return detections
      .filter((detection) => Boolean(detection.video_url))
      .map((detection) => {
        const category4S = this.getCategory4SForDetection(
          detection,
          subEngines,
        );
        const siteId = detection.monitor?.company_code || '';
        const deviceSn = encodeDeviceSn(category4S, detection.monitor_id);

        return {
          alertId: detection.id,
          pushAt: new Date().toISOString(),
          videoUrl: detection.video_url,
          siteId,
          cicSiteId: companyMapping[siteId]?.cicSiteId,
          category4S,
          deviceSn,
        };
      });
  }

  async toAlertUpdate(
    source: Detection[] | Detection,
  ): Promise<McpAlertUpdate[]> {
    const detections = Array.isArray(source) ? source : [source];
    const companyCodes = detections
      .map((eventLog) => eventLog.monitor?.company_code)
      .filter((companyCode) => companyCode !== undefined);
    const [companyMapping, subEngines] = await Promise.all([
      this.companyService.findAndMapCompanyCodeWithCicSiteId(companyCodes),
      this.loadSubEnginesByCompanyCodes(companyCodes),
    ]);
    return detections.map((detection) =>
      this.mapDetectionToAlert(detection, companyMapping, subEngines),
    );
  }

  private getCategory4SForDetection(
    detection: Detection,
    subEngines: SubEnginesByCompany,
  ): CicDeviceCategory {
    const companyCode = detection.monitor?.company_code ?? '';
    const { towerCraneSubEngines, dlSubEngines } = subEngines[companyCode] ?? {
      towerCraneSubEngines: [],
      dlSubEngines: [],
    };
    const engines = detection.engine ? [detection.engine] : [];
    return getCategory4SFromEnginesWithSubEngines(
      engines,
      towerCraneSubEngines,
      dlSubEngines,
    );
  }

  private async loadSubEnginesByCompanyCodes(
    companyCodes: string[],
  ): Promise<SubEnginesByCompany> {
    const unique = [...new Set(companyCodes)];
    const result: SubEnginesByCompany = {};
    await Promise.all(
      unique.map(async (companyCode) => {
        const [towerCraneSubEngines, dlSubEngines] = await Promise.all([
          this.companySettingService.getCameraAISubEngines(
            companyCode,
            'danger-zone-tower-crane',
          ),
          this.companySettingService.getCameraAISubEngines(
            companyCode,
            'danger-zone-dl',
          ),
        ]);
        result[companyCode] = { towerCraneSubEngines, dlSubEngines };
      }),
    );
    return result;
  }

  private mapDetectionToAlert(
    detection: Detection,
    companyMapping: { [key: string]: { siteId: string; cicSiteId?: number } },
    subEngines: SubEnginesByCompany,
  ): McpAlert {
    const category4S = this.getCategory4SForDetection(detection, subEngines);
    const siteId = detection.monitor?.company_code ?? '';
    const cicSiteId = companyMapping[siteId]?.cicSiteId;
    const deviceSn = encodeDeviceSn(category4S, detection.monitor_id);
    const alertType = getAlertTypeCodeFromEngine(detection.engine) || 'others';

    const alertMessage =
      getAlertMessageFromEngine(detection.engine) ||
      this.buildFallbackMessage(detection.engine);

    const alertStatus = 0; // default: Unprocessed
    const alertLevel = 0; // default: Notification

    return {
      category4S,
      siteId,
      cicSiteId,
      deviceSn,
      pushAt: new Date(detection.updated_at).toISOString(),
      alertProperties: {
        alertId: detection.id,
        alertType,
        alertLevel,
        alertStatus,
        alertMessage,
        alertTime: moment(detection.timestamp).toISOString(),
      },
      additionalProperties: {
        imageUrl: detection.image_url,
        licensePlate: detection.license_plate,
      },
    };
  }

  private buildFallbackMessage(engine?: string): McpAlertMessage {
    const content = engine || 'unknown';
    return {
      'en-HK': content,
      'zh-HK': content,
      'zh-CN': content,
    };
  }
}
