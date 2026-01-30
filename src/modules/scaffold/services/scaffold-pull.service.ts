import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { PaginationService } from '../../../common/services/pagination.service';
import ScaffoldDevice from '../entities/scaffold-device.entity';
import { ScaffoldDeviceMapper } from '../mappers/scaffold-device.mapper';
import { QueryDevicesDto } from '../../device/dto/device-query.dto';
import { DeviceFetchService } from '../../device/services/device-fetch.service';
import type { PaginationResult } from '../../../common/services/pagination.service';
import type { McpDevice } from '../../mcp/interfaces/mcp-device.interface';
import { numberToStringBidirectional } from '../../../common/utils/string-hash.util';
import { decodeDeviceSn } from '../../device/device.utils';
import { CicDeviceCategory } from '../../mcp/enums/device-category.enum';

@Injectable()
export class ScaffoldPullService implements DeviceFetchService {
  private readonly logger = new Logger(ScaffoldPullService.name);

  constructor(
    @InjectModel(ScaffoldDevice)
    private readonly deviceRepo: typeof ScaffoldDevice,
    private readonly paginationService: PaginationService,
    private readonly deviceMapper: ScaffoldDeviceMapper,
  ) {}

  async getDevices(
    query: QueryDevicesDto,
  ): Promise<PaginationResult<McpDevice>> {
    const additionalWhere: Record<string, unknown> = {};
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
      // For scaffold, deviceSn maps to device_id field
      additionalWhere.device_id = query.deviceSn;
    }

    const pagination =
      await this.paginationService.paginateWithDto<ScaffoldDevice>(
        this.deviceRepo,
        query,
        additionalWhere,
        ['updated_at', 'DESC'],
        'updated_at',
      );

    const list: McpDevice[] = await this.deviceMapper.toCreate(pagination.list);

    return {
      ...pagination,
      list,
    };
  }

  async getDeviceBySn(deviceSn: string): Promise<McpDevice> {
    let rawSn = deviceSn;
    try {
      const decoded = decodeDeviceSn(deviceSn);
      if (decoded.category4S !== CicDeviceCategory.SCAFFOLD_COUPLER) {
        throw new BadRequestException(
          'Device does not belong to scaffold-coupler',
        );
      }
      rawSn = decoded.deviceSn;
    } catch (error) {
      this.logger.debug(
        `Scaffold getDeviceBySn fallback to raw SN: ${deviceSn}`,
      );
    }

    // Query by device_id field
    const record = await this.deviceRepo.findOne({
      where: { device_id: rawSn },
    });
    if (!record) {
      throw new BadRequestException(`Scaffold device ${deviceSn} not found`);
    }

    const [mapped] = await this.deviceMapper.toCreate(record);
    return mapped;
  }
}
