import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { MissingParamException } from '../../../common/exceptions/missing-param.exception';
import { InjectModel } from '@nestjs/sequelize';
import { PaginationService } from '../../../common/services/pagination.service';
import MewpDevice from '../entities/mewp-device.entity';
import { MewpDeviceMapper } from '../mappers/mewp-device.mapper';
import { QueryDevicesDto } from '../../device/dto/device-query.dto';
import { DeviceFetchService } from '../../device/services/device-fetch.service';
import type { PaginationResult } from '../../../common/services/pagination.service';
import type { McpDevice } from '../../mcp/interfaces/mcp-device.interface';
import { numberToStringBidirectional } from '../../../common/utils/string-hash.util';
import { decodeDeviceSn } from '../../device/device.utils';
import { CicDeviceCategory } from '../../mcp/enums/device-category.enum';
import { Op } from 'sequelize';
import { CompanyService } from 'src/modules/company/services/company.service';

@Injectable()
export class MewpPullService implements DeviceFetchService {
  private readonly logger = new Logger(MewpPullService.name);

  constructor(
    @InjectModel(MewpDevice)
    private readonly deviceRepo: typeof MewpDevice,
    private readonly paginationService: PaginationService,
    private readonly deviceMapper: MewpDeviceMapper,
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
      // CIC spec (Appendix K, Page 197): Missing parameters → 10002
      throw new MissingParamException('missing parameters: siteId');
    }

    if (query.deviceSn) {
      // deviceSn might be encoded (format: "shortCode.deviceSn") or raw device_id
      // Try to decode first, if it fails, use as raw device_id
      try {
        const decoded = decodeDeviceSn(query.deviceSn);
        if (decoded.category4S === CicDeviceCategory.MEWP) {
          additionalWhere.device_id = decoded.deviceSn;
        } else {
          // If decoded category doesn't match, use as raw device_id
          additionalWhere.device_id = query.deviceSn;
        }
      } catch {
        // If decode fails, use as raw device_id
        additionalWhere.device_id = query.deviceSn;
      }
    }

    // Handle time range filtering on updated_at (maps to pushAt in response)
    // According to CIC spec: startTime/endTime filter by pushAt range
    if (query.startTime || query.endTime) {
      const timeFilter: Record<string | symbol, unknown> = {};
      if (query.startTime) {
        timeFilter[Op.gte] = new Date(query.startTime);
      }
      if (query.endTime) {
        timeFilter[Op.lte] = new Date(query.endTime);
      }
      additionalWhere.updated_at = timeFilter;
    }

    const pagination = await this.paginationService.paginateWithDto<MewpDevice>(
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
      if (decoded.category4S !== CicDeviceCategory.MEWP) {
        throw new BadRequestException('Device does not belong to mewp');
      }
      rawSn = decoded.deviceSn;
    } catch (error) {
      this.logger.debug(`MEWP getDeviceBySn fallback to raw SN: ${deviceSn}`);
    }

    // Query by device_id field
    const record = await this.deviceRepo.findOne({
      where: { device_id: rawSn, company_code: siteId },
    });
    if (!record) {
      // CIC spec: Not found → 40400
      throw new NotFoundException(`MEWP device ${deviceSn} not found`);
    }

    const [mapped] = await this.deviceMapper.toCreate(record);
    return mapped;
  }
}
