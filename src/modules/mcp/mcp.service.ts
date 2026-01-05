import { Injectable } from '@nestjs/common';
import { CmpOAuthService } from '../../common/services/cmp-oauth.service';
import { McpAlertMapper } from './interfaces/mcp-alert-mapper.interface';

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
}
