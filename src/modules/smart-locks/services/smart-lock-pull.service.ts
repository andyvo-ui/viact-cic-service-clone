import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { PaginationService } from '../../../common/services/pagination.service';
import { SmartLockDeviceInfo } from '../entities/smart_lock_device_info.entity';
import { SmartLockDeviceMapper } from '../mappers/smart-lock-device.mapper';
import { QueryDevicesDto } from '../../device/dto/device-query.dto';
import { DeviceFetchService } from '../../device/services/device-fetch.service';
import type { PaginationResult } from '../../../common/services/pagination.service';
import type { McpDevice } from '../../mcp/interfaces/mcp-device.interface';
import { numberToStringBidirectional } from '../../../common/utils/string-hash.util';
import { decodeDeviceSn } from '../../device/device.utils';
import { CicDeviceCategory } from '../../mcp/enums/device-category.enum';

@Injectable()
export class SmartLockPullService implements DeviceFetchService {
  private readonly logger = new Logger(SmartLockPullService.name);

  constructor(
    @InjectModel(SmartLockDeviceInfo)
    private readonly deviceRepo: typeof SmartLockDeviceInfo,
    private readonly paginationService: PaginationService,
    private readonly deviceMapper: SmartLockDeviceMapper,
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
      const decoded = decodeDeviceSn(query.deviceSn);
      if (decoded.category4S !== CicDeviceCategory.LOCK_KEY) {
        throw new BadRequestException('Device does not belong to smart-locks');
      }
      additionalWhere.id = decoded.deviceSn;
    }

    const pagination =
      await this.paginationService.paginateWithDto<SmartLockDeviceInfo>(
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

  async getDeviceBySn(deviceSn: string, siteId: string): Promise<McpDevice> {
    let rawSn = deviceSn;
    try {
      const decoded = decodeDeviceSn(deviceSn);
      if (decoded.category4S !== CicDeviceCategory.LOCK_KEY) {
        throw new BadRequestException('Device does not belong to smart-locks');
      }
      rawSn = decoded.deviceSn;
    } catch (error) {
      this.logger.debug(
        `SmartLock getDeviceBySn fallback to raw SN: ${deviceSn}`,
      );
    }

    const record = await this.deviceRepo.findOne({
      where: { id: rawSn, company_code: siteId },
    });
    if (!record) {
      throw new BadRequestException(`Smart lock device ${deviceSn} not found`);
    }

    const [mapped] = await this.deviceMapper.toCreate(record);
    return mapped;
  }
}
