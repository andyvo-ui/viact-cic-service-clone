import { Injectable } from '@nestjs/common';
import Detection from '../entities/detection.entity';
import { McpAlertMapper } from '../../mcp/interfaces/mcp-alert-mapper.interface';
import {
  McpAlert,
  McpAlertMedia,
  McpAlertUpdate,
} from '../../mcp/interfaces/mcp-alert.interface';
import {
  getAiMonitorCategory4SFromEngine,
  getAlertMessageFromEngine,
  getAlertMessageIdFromEngine,
} from '../constants';
import { CompanyService } from 'src/modules/company/services/company.service';
import { McpAlertMessage } from 'src/modules/mcp/interfaces/mcp-alert-message.interface';
import { encodeDeviceSn } from 'src/modules/device/device.utils';
import moment from 'moment-timezone';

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
        const category4S = getAiMonitorCategory4SFromEngine(detection.engine);
        const siteId =
          detection.company?.company_code ||
          detection.monitor?.company_code ||
          '';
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
    const category4S = getAiMonitorCategory4SFromEngine(detection.engine);
    const siteId =
      detection.company_code ??
      detection.company?.company_code ??
      detection.monitor?.company_code ??
      '';
    const cicSiteId = companyMapping[siteId]?.cicSiteId;
    const deviceSn = encodeDeviceSn(category4S, detection.monitor_id);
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
      category4S,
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
