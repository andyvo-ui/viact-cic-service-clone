import { Injectable, Logger } from '@nestjs/common';
import { CmpOAuthService } from './cmp-oauth.service';
import { McpAlertMapper } from '../interfaces/mcp-alert-mapper.interface';
import { McpDeviceMapper } from '../interfaces/mcp-device-mapper.interface';
import { McpSoftwareMapper } from '../interfaces/mcp-software-mapper.interface';
import { McpSoftware } from '../interfaces/mcp-software.interface';
import { McpLogService } from '../services/mcp-log.service';
import { McpBaseData } from '../interfaces/mcp-alert.interface';
import {
  McpLogAction,
  McpLogResource,
  McpLogStatus,
} from '../interfaces/mcp-log.interface';
import { CicSoftwareCategory } from '../enums/software-category.enum';
import { CicDeviceCategory } from '../enums/device-category.enum';
@Injectable()
export class McpService {
  private readonly logger = new Logger(McpService.name);
  constructor(
    private readonly cmpOAuthService: CmpOAuthService,
    private readonly mcpLogService: McpLogService,
  ) {}

  async pushAlerts<TSource>(
    source: TSource,
    mapper: McpAlertMapper<TSource>,
  ): Promise<void> {
    const alerts = await mapper.toAlert(source);
    if (!alerts.length) {
      this.logger.warn(
        'pushAlerts: No alerts to push after mapping (mapper returned empty array)',
      );
      return;
    }
    this.logger.log(
      `pushAlerts: Mapped ${alerts.length} alert(s) - preparing to call CMP API`,
    );
    try {
      await this.cmpOAuthService.callApi('/api/v1/alerts', 'POST', alerts);
      await this.logDataGroupedBySite(
        alerts.map((alert) => ({ ...alert, deviceSn: alert.deviceSn || '' })),
        McpLogAction.CREATE,
        McpLogResource.ALERT,
      );
    } catch (error: unknown) {
      await this.logDataGroupedBySite(
        alerts,
        McpLogAction.CREATE,
        McpLogResource.ALERT,
        McpLogStatus.ERROR,
        error instanceof Error ? error.message : 'Unknown error',
      );
      throw error;
    }
  }

  async updateAlerts<TSource>(
    source: TSource,
    mapper: McpAlertMapper<TSource>,
  ): Promise<void> {
    if (!mapper.toAlertUpdate) {
      return;
    }
    const updates = await mapper.toAlertUpdate(source);
    for (const update of updates) {
      if (!update.alertProperties.alertId) {
        continue;
      }
      try {
        await this.cmpOAuthService.callApi(
          `/api/v1/alerts/${update.alertProperties.alertId}`,
          'PATCH',
          update,
        );
        await this.logDataGroupedBySite(
          [update],
          McpLogAction.UPDATE,
          McpLogResource.ALERT,
        );
      } catch (error: unknown) {
        await this.logDataGroupedBySite(
          [update],
          McpLogAction.UPDATE,
          McpLogResource.ALERT,
          McpLogStatus.ERROR,
          error instanceof Error ? error.message : 'Unknown error',
        );
        throw error;
      }
    }
  }

  async pushAlertMedias<TSource>(
    source: TSource,
    mapper: McpAlertMapper<TSource>,
  ): Promise<void> {
    if (!mapper.toAlertMedia) {
      return;
    }
    const medias = await mapper.toAlertMedia(source);
    if (!medias.length) {
      return;
    }
    try {
      await this.cmpOAuthService.callApi(
        '/api/v1/alerts/medias',
        'POST',
        medias,
      );
      await this.logDataGroupedBySite(
        medias,
        McpLogAction.CREATE,
        McpLogResource.ALERT_MEDIA,
      );
    } catch (error: unknown) {
      await this.logDataGroupedBySite(
        medias,
        McpLogAction.CREATE,
        McpLogResource.ALERT_MEDIA,
        McpLogStatus.ERROR,
        error instanceof Error ? error.message : 'Unknown error',
      );
      throw error;
    }
  }

  async pushDevices<TSource>(
    source: TSource,
    mapper: McpDeviceMapper<TSource>,
  ): Promise<void> {
    // Validate company_code for each device in source
    this.validateDevicesCompanyCode(source);

    const devices = await mapper.toCreate(source);
    if (!devices.length) {
      this.logger.warn(
        'pushDevices: No devices to push after mapping (mapper returned empty array)',
      );
      return;
    }
    this.logger.log(
      `pushDevices: Mapped ${devices.length} device(s) - preparing to call CMP API`,
    );
    try {
      await this.cmpOAuthService.callApi('/api/v1/devices', 'POST', devices);
      await this.logDataGroupedBySite(
        devices,
        McpLogAction.CREATE,
        McpLogResource.DEVICE,
      );
    } catch (error: unknown) {
      await this.logDataGroupedBySite(
        devices,
        McpLogAction.CREATE,
        McpLogResource.DEVICE,
        McpLogStatus.ERROR,
        error instanceof Error ? error.message : 'Unknown error',
      );
      throw error;
    }
  }

  async updateDevices<TSource>(
    source: TSource,
    mapper: McpDeviceMapper<TSource>,
  ): Promise<void> {
    // Validate company_code for each device in source
    this.validateDevicesCompanyCode(source);

    const updates = await mapper.toUpdate(source);
    for (const update of updates) {
      try {
        await this.cmpOAuthService.callApi(
          `/api/v1/devices/${update.deviceProperties.deviceSn}`,
          'PATCH',
          update,
          undefined,
          update.siteId,
        );
        await this.logDataGroupedBySite(
          [update],
          McpLogAction.UPDATE,
          McpLogResource.DEVICE,
        );
      } catch (error: unknown) {
        await this.logDataGroupedBySite(
          [update],
          McpLogAction.UPDATE,
          McpLogResource.DEVICE,
          McpLogStatus.ERROR,
          error instanceof Error ? error.message : 'Unknown error',
        );
        throw error;
      }
    }
  }

  async deleteDevices<TSource>(
    source: TSource,
    mapper: McpDeviceMapper<TSource>,
  ): Promise<void> {
    // Validate company_code for each device in source
    this.validateDevicesCompanyCode(source);

    const devices = await mapper.toDelete(source);
    for (const device of devices) {
      try {
        await this.cmpOAuthService.callApi(
          `/api/v1/devices/${device.deviceSn}`,
          'DELETE',
          undefined,
          undefined,
          device.siteId,
        );
        await this.logDataGroupedBySite(
          [device],
          McpLogAction.DELETE,
          McpLogResource.DEVICE,
        );
      } catch (error: unknown) {
        await this.logDataGroupedBySite(
          [device],
          McpLogAction.DELETE,
          McpLogResource.DEVICE,
          McpLogStatus.ERROR,
          error instanceof Error ? error.message : 'Unknown error',
        );
        throw error;
      }
    }
  }

  async pushSoftware<TSource>(
    source: TSource,
    mapper: McpSoftwareMapper<TSource>,
    category4S: CicSoftwareCategory,
  ): Promise<void> {
    // Use toPush if available (for format conversion), otherwise use toCreate
    const mapperWithPush = mapper as McpSoftwareMapper<TSource> & {
      toPush?: (source: TSource) => Promise<McpSoftware[]>;
    };
    const software = mapperWithPush.toPush
      ? await mapperWithPush.toPush(source)
      : await mapper.toCreate(source);
    if (!software.length) {
      return;
    }
    try {
      await this.cmpOAuthService.callApi(
        `/api/v1/software/${category4S}`,
        'POST',
        software,
      );
      await this.logDataGroupedBySite(
        software,
        McpLogAction.CREATE,
        McpLogResource.SOFTWARE,
        McpLogStatus.SUCCESS,
        undefined,
        category4S,
      );
    } catch (error: unknown) {
      await this.logDataGroupedBySite(
        software,
        McpLogAction.CREATE,
        McpLogResource.SOFTWARE,
        McpLogStatus.ERROR,
        error instanceof Error ? error.message : 'Unknown error',
        category4S,
      );
      throw error;
    }
  }

  async updateSoftware<TSource>(
    source: TSource,
    mapper: McpSoftwareMapper<TSource>,
    category4S: CicSoftwareCategory,
  ): Promise<void> {
    if (!mapper.toUpdate) {
      return;
    }
    const updates = await mapper.toUpdate(source);
    for (const update of updates) {
      if (!update.id) {
        continue;
      }
      try {
        // Extract properties to send (exclude id and metadata fields)
        // eslint-disable-next-line @typescript-eslint/no-unused-vars
        const { id, siteId, cicSiteId, category4S: _, ...rest } = update;
        const payload = { siteId, cicSiteId, ...rest };

        await this.cmpOAuthService.callApi(
          `/api/v1/software/${category4S}/${id}`,
          'PATCH',
          payload,
          undefined,
          siteId,
        );
        await this.logDataGroupedBySite(
          [update],
          McpLogAction.UPDATE,
          McpLogResource.SOFTWARE,
          McpLogStatus.SUCCESS,
          undefined,
          category4S,
        );
      } catch (error: unknown) {
        await this.logDataGroupedBySite(
          [update],
          McpLogAction.UPDATE,
          McpLogResource.SOFTWARE,
          McpLogStatus.ERROR,
          error instanceof Error ? error.message : 'Unknown error',
          category4S,
        );
        throw error;
      }
    }
  }

  async deleteSoftware<TSource>(
    source: TSource,
    mapper: McpSoftwareMapper<TSource>,
    category4S: CicSoftwareCategory,
  ): Promise<void> {
    if (!mapper.toDelete) {
      return;
    }
    const deletions = await mapper.toDelete(source);
    for (const deletion of deletions) {
      try {
        await this.cmpOAuthService.callApi(
          `/api/v1/software/${category4S}/${deletion.id}`,
          'DELETE',
          undefined,
          undefined,
          deletion.siteId,
        );
        await this.logDataGroupedBySite(
          [deletion],
          McpLogAction.DELETE,
          McpLogResource.SOFTWARE,
          McpLogStatus.SUCCESS,
          undefined,
          category4S,
        );
      } catch (error: unknown) {
        await this.logDataGroupedBySite(
          [deletion],
          McpLogAction.DELETE,
          McpLogResource.SOFTWARE,
          McpLogStatus.ERROR,
          error instanceof Error ? error.message : 'Unknown error',
          category4S,
        );
        throw error;
      }
    }
  }

  /**
   * Validates that all devices in the source have valid company_code
   * @param source - Source device(s) to validate
   * @throws Error if any device has invalid company_code
   */
  private validateDevicesCompanyCode<TSource>(source: TSource): void {
    const devices = Array.isArray(source) ? source : [source];

    devices.forEach((device, index) => {
      if (
        typeof device === 'object' &&
        device !== null &&
        'company_code' in device
      ) {
        this.validateCompanyCode(
          (device as { company_code: unknown }).company_code,
          index,
        );
      }
    });
  }

  /**
   * Validates a single company_code value
   * @param companyCode - Company code to validate
   * @param index - Index of the device in the array (for error messages)
   * @throws Error if company_code is null, undefined, or empty string
   */
  private validateCompanyCode(companyCode: unknown, index: number): void {
    if (
      companyCode === null ||
      companyCode === undefined ||
      (typeof companyCode === 'string' && companyCode.trim() === '')
    ) {
      throw new Error(
        `Invalid company_code at device index ${index}: company_code cannot be null, undefined, or empty`,
      );
    }
  }

  /**
   * Log data grouped by site
   * Used for all MCP resources: devices, alerts, and software
   * @param entries - Array of MCP base data entries
   * @param action - Log action (CREATE, UPDATE, DELETE)
   * @param resource - Resource type (DEVICE, ALERT, SOFTWARE, etc.)
   * @param status - Log status (SUCCESS or ERROR)
   * @param errorMessage - Optional error message
   * @param overrideCategory4S - Optional category4S to override entry's category (used for software)
   */
  private async logDataGroupedBySite(
    entries: (McpBaseData & { deviceSn?: string })[],
    action: McpLogAction,
    resource: McpLogResource,
    status: McpLogStatus = McpLogStatus.SUCCESS,
    errorMessage?: string,
    overrideCategory4S?: string,
  ): Promise<void> {
    const grouped = entries.reduce(
      (acc, entry) => {
        const category = overrideCategory4S ?? entry.category4S ?? '';
        const key = `${category}:${entry.siteId ?? ''}:${entry.cicSiteId ?? ''}`;
        if (!acc[key]) {
          acc[key] = [];
        }
        acc[key].push(entry);
        return acc;
      },
      {} as Record<string, (McpBaseData & { deviceSn?: string })[]>,
    );

    await Promise.all(
      Object.entries(grouped).map(async ([, group]) => {
        const firstEntry = group[0];
        if (!firstEntry) return;

        await this.mcpLogService.log({
          timestamp: new Date().toISOString(),
          action,
          resource,
          category4S: overrideCategory4S
            ? (overrideCategory4S as CicSoftwareCategory | CicDeviceCategory)
            : firstEntry.category4S,
          siteId: firstEntry.siteId,
          deviceSn: firstEntry.deviceSn ?? '',
          cicSiteId: firstEntry.cicSiteId
            ? Number(firstEntry.cicSiteId)
            : undefined,
          status,
          errorMessage,
          payload: group,
        });
      }),
    );
  }
}
