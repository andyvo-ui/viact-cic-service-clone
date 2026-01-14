import { Injectable } from '@nestjs/common';
import Detection from '../entities/detection.entity';
import { McpAlertMapper } from '../../mcp/interfaces/mcp-alert-mapper.interface';
import {
  McpAlert,
  McpAlertMedia,
  McpAlertUpdate,
} from '../../mcp/interfaces/mcp-alert.interface';
import {
  getAlertMessageFromEngine,
  getAlertMessageIdFromEngine,
} from '../constants';
import { CicDeviceCategory } from 'src/modules/mcp/enums/device-category.enum';
import { CompanyService } from 'src/modules/company/services/company.service';
import { McpAlertMessage } from 'src/modules/mcp/interfaces/mcp-alert-message.interface';
import { encodeDeviceSn } from 'src/modules/device/device.utils';

@Injectable()
export class AiCameraAlertMapper implements McpAlertMapper<
  Detection[] | Detection
> {
  constructor(private readonly companyService: CompanyService) {}

  async toAlert(source: Detection[] | Detection): Promise<McpAlert[]> {
    const detections = Array.isArray(source) ? source : [source];
    const companyCodes = detections
      .map(
        (eventLog) =>
          eventLog.company_code ??
          eventLog.company?.company_code ??
          eventLog.monitor?.company_code,
      )
      .filter((companyCode) => companyCode !== undefined);
    const companyMapping =
      await this.companyService.findAndMapCompanyCodeWithCicSiteId(
        companyCodes,
      );
    return detections.map((detection) =>
      this.mapDetectionToAlert(detection, companyMapping),
    );
  }

  async toAlertMedia(
    source: Detection[] | Detection,
  ): Promise<McpAlertMedia[]> {
    const detections = Array.isArray(source) ? source : [source];
    const companyCodes = detections
      .map(
        (eventLog) =>
          eventLog.company_code ??
          eventLog.company?.company_code ??
          eventLog.monitor?.company_code,
      )
      .filter((companyCode) => companyCode !== undefined);
    const companyMapping =
      await this.companyService.findAndMapCompanyCodeWithCicSiteId(
        companyCodes,
      );

    return detections
      .filter((detection) => Boolean(detection.video_url))
      .map((detection) => {
        const siteId =
          detection.company?.company_code ||
          detection.monitor?.company_code ||
          '';
        return {
          alertId: detection.id,
          pushAt: new Date().toISOString(),
          videoUrl: detection.video_url,
          siteId,
          cicSiteId: companyMapping[siteId]?.cicSiteId,
          category4S: CicDeviceCategory.AI_MONITORING,
          deviceSn: encodeDeviceSn(
            CicDeviceCategory.AI_MONITORING,
            detection.monitor_id,
          ),
        };
      });
  }

  async toAlertUpdate(
    source: Detection[] | Detection,
  ): Promise<McpAlertUpdate[]> {
    const detections = Array.isArray(source) ? source : [source];
    const companyCodes = detections
      .map(
        (eventLog) =>
          eventLog.company_code ??
          eventLog.company?.company_code ??
          eventLog.monitor?.company_code,
      )
      .filter((companyCode) => companyCode !== undefined);
    const companyMapping =
      await this.companyService.findAndMapCompanyCodeWithCicSiteId(
        companyCodes,
      );
    return detections.map((detection) =>
      this.mapDetectionToAlert(detection, companyMapping),
    );
  }

  private mapDetectionToAlert(
    detection: Detection,
    companyMapping: { [key: string]: { siteId: string; cicSiteId?: number } },
  ): McpAlert {
    const siteId =
      detection.company_code ??
      detection.company?.company_code ??
      detection.monitor?.company_code ??
      '';
    const cicSiteId = companyMapping[siteId]?.cicSiteId;
    const deviceSn = encodeDeviceSn(
      CicDeviceCategory.AI_MONITORING,
      detection.monitor_id,
    );
    const alertType =
      getAlertMessageIdFromEngine(detection.engine)?.toString() ||
      detection.engine ||
      'unknown';

    const alertMessage =
      getAlertMessageFromEngine(detection.engine) ||
      this.buildFallbackMessage(detection.engine);

    const alertStatus = 0; // default: Unprocessed
    const alertLevel = 0; // default: Notification

    return {
      category4S: CicDeviceCategory.AI_MONITORING,
      siteId,
      cicSiteId,
      deviceSn,
      pushAt: new Date().toISOString(),
      alertProperties: {
        alertId: detection.id,
        alertType,
        alertLevel,
        alertStatus,
        alertMessage,
        alertTime: (detection.timestamp || new Date()).toISOString(),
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
