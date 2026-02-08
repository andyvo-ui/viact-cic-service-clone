import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { PaginationService } from '../../../common/services/pagination.service';
import { SmartWatch } from '../entities/smart_watch.entity';
import { SmartWatchDeviceMapper } from '../mappers/smart-watch-device.mapper';
import { QueryDevicesDto } from '../../device/dto/device-query.dto';
import { DeviceFetchService } from '../../device/services/device-fetch.service';
import type { PaginationResult } from '../../../common/services/pagination.service';
import type { McpDevice } from '../../mcp/interfaces/mcp-device.interface';
import { numberToStringBidirectional } from '../../../common/utils/string-hash.util';
import { decodeDeviceSn } from '../../device/device.utils';
import { CicDeviceCategory } from '../../mcp/enums/device-category.enum';
import { CompanyService } from 'src/modules/company/services/company.service';

@Injectable()
export class SmartWatchPullService implements DeviceFetchService {
  private readonly logger = new Logger(SmartWatchPullService.name);

  constructor(
    @InjectModel(SmartWatch)
    private readonly deviceRepo: typeof SmartWatch,
    private readonly paginationService: PaginationService,
    private readonly deviceMapper: SmartWatchDeviceMapper,
    private readonly companyService: CompanyService,
  ) {}

  async getDevices(
    query: QueryDevicesDto,
  ): Promise<PaginationResult<McpDevice>> {
    const additionalWhere: Record<string, unknown> = {};
    if (query.siteId) {
      additionalWhere.company_code = query.siteId;
    } else if (query.cicSiteId) {
      const company = await this.companyService.findByCicSiteId(
        query.cicSiteId,
      );
      if (!company) {
        throw new BadRequestException('Company not found');
      }
      additionalWhere.company_code = company.company_code;
    } else {
      throw new BadRequestException('Either siteId or cicSiteId is required');
    }

    if (query.deviceSn) {
      const decoded = decodeDeviceSn(query.deviceSn);
      if (decoded.category4S !== CicDeviceCategory.SMART_MONITORING_DEVICE) {
        throw new BadRequestException(
          'Device does not belong to smart-watches',
        );
      }
      additionalWhere.id = decoded.deviceSn;
    }

    const pagination = await this.paginationService.paginateWithDto<SmartWatch>(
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
      if (decoded.category4S !== CicDeviceCategory.SMART_MONITORING_DEVICE) {
        throw new BadRequestException(
          'Device does not belong to smart-watches',
        );
      }
      rawSn = decoded.deviceSn;
    } catch (error) {
      this.logger.debug(
        `SmartWatch getDeviceBySn fallback to raw SN: ${deviceSn}`,
      );
    }

    const record = await this.deviceRepo.findOne({
      where: { id: rawSn, company_code: siteId },
    });
    if (!record) {
      throw new BadRequestException(`Smart watch device ${deviceSn} not found`);
    }

    const [mapped] = await this.deviceMapper.toCreate(record);
    return mapped;
  }
}
