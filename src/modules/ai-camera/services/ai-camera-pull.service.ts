import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import { WhereOptions } from 'sequelize';
import { Monitor } from '../entities/monitor.entity';
import { InjectModel } from '@nestjs/sequelize';
import { PaginationService } from '../../../common/services/pagination.service';
import Detection from '../entities/detection.entity';
import { numberToStringBidirectional } from '../../../common/utils/string-hash.util';
import { AiCameraAlertMapper } from '../mappers/ai-camera-alert.mapper';
import { DeviceFetchService } from '../../device/services/device-fetch.service';
import { QueryDevicesDto } from '../../device/dto/device-query.dto';
import { McpDevice } from '../../mcp/interfaces/mcp-device.interface';
import type { PaginationResult } from '../../../common/services/pagination.service';
import { AiCameraDeviceMapper } from '../mappers/ai-camera-device.mapper';
import { CicDeviceCategory } from 'src/modules/mcp/enums/device-category.enum';
import { decodeDeviceSn } from 'src/modules/device/device.utils';

@Injectable()
export class AiMonitoringPullService implements DeviceFetchService {
  private readonly logger = new Logger(AiMonitoringPullService.name);

  constructor(
    @InjectModel(Monitor)
    private readonly monitorRepository: typeof Monitor,
    @InjectModel(Detection)
    private readonly detectionRepository: typeof Detection,
    private readonly paginationService: PaginationService,
    private readonly aiCameraAlertMapper: AiCameraAlertMapper,
    private readonly aiCameraDeviceMapper: AiCameraDeviceMapper,
  ) {}

  async getDevices(
    query: QueryDevicesDto,
  ): Promise<PaginationResult<McpDevice>> {
    const additionalWhere: WhereOptions = {};
    if (query.siteId) {
      additionalWhere.company_code = query.siteId;
    } else if (query.cicSiteId) {
      additionalWhere.company_code = numberToStringBidirectional(
        query.cicSiteId,
      );
    } else {
      throw new BadRequestException('Either siteId or cicSiteId is required');
    }

    if (query.deviceSn) {
      const decoded = decodeDeviceSn(query.deviceSn);
      additionalWhere.id = decoded.deviceSn;
    }

    if (query.category4S === CicDeviceCategory.TOWER_CRANE) {
      additionalWhere.engines = '["danger-zone-tower-crane"]';
    } else if (query.category4S === CicDeviceCategory.MOBILE_PLANT_OPERATION) {
      additionalWhere.engines = '["danger-zone-dl"]';
    }

    const pagination = await this.paginationService.paginateWithDto<Monitor>(
      this.monitorRepository,
      query,
      additionalWhere,
      ['updated_at', 'DESC'],
      'updated_at',
    );
    const list: McpDevice[] = await this.aiCameraDeviceMapper.toCreate(
      pagination.list,
    );

    return {
      ...pagination,
      list,
    };
  }

  async getDeviceBySn(deviceSn: string, siteId: string): Promise<McpDevice> {
    const record = await this.monitorRepository.findOne({
      where: { id: deviceSn, company_code: siteId },
    });

    if (!record) {
      throw new Error(`AI Monitoring device with SN ${deviceSn} not found`);
    }

    const [device] = await this.aiCameraDeviceMapper.toCreate(record);

    return device;
  }
}
