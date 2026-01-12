import { Injectable } from '@nestjs/common';
import { CmpOAuthService } from './cmp-oauth.service';
import { McpAlertMapper } from './interfaces/mcp-alert-mapper.interface';
import { McpDeviceMapper } from './interfaces/mcp-device-mapper.interface';

@Injectable()
export class McpService {
  constructor(private readonly cmpOAuthService: CmpOAuthService) {}

  async pushAlerts<TSource>(
    source: TSource,
    mapper: McpAlertMapper<TSource>,
  ): Promise<void> {
    const alerts = mapper.toAlert(source);
    if (!alerts.length) {
      return;
    }
    await this.cmpOAuthService.callApi('/api/v1/alerts', 'POST', alerts);
  }

  async updateAlerts<TSource>(
    source: TSource,
    mapper: McpAlertMapper<TSource>,
  ): Promise<void> {
    if (!mapper.toAlertUpdate) {
      return;
    }
    const updates = mapper.toAlertUpdate(source);
    for (const update of updates) {
      if (!update.alertProperties.alertId) {
        continue;
      }
      await this.cmpOAuthService.callApi(
        `/api/v1/alerts/${update.alertProperties.alertId}`,
        'PATCH',
        update,
      );
    }
  }

  async pushAlertMedias<TSource>(
    source: TSource,
    mapper: McpAlertMapper<TSource>,
  ): Promise<void> {
    if (!mapper.toAlertMedia) {
      return;
    }
    const medias = mapper.toAlertMedia(source);
    if (!medias.length) {
      return;
    }
    await this.cmpOAuthService.callApi('/api/v1/alerts/medias', 'POST', medias);
  }

  async pushDevices<TSource>(
    source: TSource,
    mapper: McpDeviceMapper<TSource>,
  ): Promise<void> {
    const devices = mapper.toCreate(source);
    if (!devices.length) {
      return;
    }
    await this.cmpOAuthService.callApi('/api/v1/devices', 'POST', devices);
  }

  async updateDevices<TSource>(
    source: TSource,
    mapper: McpDeviceMapper<TSource>,
  ): Promise<void> {
    const updates = mapper.toUpdate(source);
    for (const update of updates) {
      await this.cmpOAuthService.callApi(
        `/api/v1/devices/${update.deviceProperties.deviceSn}`,
        'PATCH',
        update,
        undefined,
        update.siteId,
      );
    }
  }

  async deleteDevices<TSource>(
    source: TSource,
    mapper: McpDeviceMapper<TSource>,
  ): Promise<void> {
    const deletions = mapper.toDelete(source);
    for (const deletion of deletions) {
      await this.cmpOAuthService.callApi(
        `/api/v1/devices/${deletion.deviceSn}`,
        'DELETE',
        undefined,
        undefined,
        deletion.siteId,
      );
    }
  }
}
