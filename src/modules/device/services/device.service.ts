import { BadRequestException, Injectable } from '@nestjs/common';
import { CicDeviceCategory } from '../../mcp/enums/device-category.enum';
import { McpDevice } from '../../mcp/interfaces/mcp-device.interface';
import type { PaginationResult } from '../../../common/services/pagination.service';
import { QueryDevicesDto } from '../dto/device-query.dto';
import { decodeDeviceSn } from '../device.utils';
import { DeviceFetchService } from './device-fetch.service';
import { AiMonitoringPullService } from '../../ai-camera/services/ai-camera-pull.service';
import { SmartGatePullService } from '../../smart-gate/services/smart-gate-pull.service';
import { SmartLockPullService } from '../../smart-locks/services/smart-lock-pull.service';
import { SmartWatchPullService } from '../../smart-watches/services/smart-watch-pull.service';
import { GasSensorPullService } from '../../gas-sensors/services/gas-sensor-pull.service';
import { ScaffoldPullService } from '../../scaffold/services/scaffold-pull.service';
import { MewpPullService } from '../../mewp/services/mewp-pull.service';

@Injectable()
export class DeviceService {
  private readonly fetcherMap: Partial<
    Record<CicDeviceCategory, DeviceFetchService>
  >;

  constructor(
    private readonly aiMonitoringFetcher: AiMonitoringPullService,
    private readonly smartGateFetcher: SmartGatePullService,
    private readonly smartLockFetcher: SmartLockPullService,
    private readonly smartWatchFetcher: SmartWatchPullService,
    private readonly gasSensorFetcher: GasSensorPullService,
    private readonly scaffoldFetcher: ScaffoldPullService,
    private readonly mewpFetcher: MewpPullService,
  ) {
    this.fetcherMap = {
      [CicDeviceCategory.AI_MONITORING]: aiMonitoringFetcher,
      [CicDeviceCategory.TOWER_CRANE]: aiMonitoringFetcher,
      [CicDeviceCategory.MOBILE_PLANT_OPERATION]: aiMonitoringFetcher,
      [CicDeviceCategory.SMART_GATE]: smartGateFetcher,
      [CicDeviceCategory.LOCK_KEY]: smartLockFetcher,
      [CicDeviceCategory.SMART_MONITORING_DEVICE]: smartWatchFetcher,
      [CicDeviceCategory.CONFINED_SPACE]: gasSensorFetcher,
      [CicDeviceCategory.SCAFFOLD_COUPLER]: scaffoldFetcher,
      [CicDeviceCategory.MEWP]: mewpFetcher,
    };
  }

  async getDevices(
    query: QueryDevicesDto,
  ): Promise<PaginationResult<McpDevice>> {
    const fetcher = this.fetcherMap[query.category4S];
    if (!fetcher) {
      throw new BadRequestException(
        `Unsupported category4S: ${query.category4S}`,
      );
    }
    return fetcher.getDevices(query);
  }

  async getDeviceBySn(
    deviceSnEncoded: string,
    siteId: string,
  ): Promise<McpDevice> {
    const { category4S, deviceSn } = decodeDeviceSn(deviceSnEncoded);
    const fetcher = this.fetcherMap[category4S];
    if (!fetcher) {
      throw new BadRequestException(`Unsupported category4S: ${category4S}`);
    }
    return fetcher.getDeviceBySn(deviceSn, siteId);
  }
}
