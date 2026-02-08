import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { PaginationService } from '../../../common/services/pagination.service';
import { GasSensor } from '../entities/gas-sensor.entity';
import { GasSensorDeviceMapper } from '../mappers/gas-sensor-device.mapper';
import { QueryDevicesDto } from '../../device/dto/device-query.dto';
import { DeviceFetchService } from '../../device/services/device-fetch.service';
import type { PaginationResult } from '../../../common/services/pagination.service';
import type { McpDevice } from '../../mcp/interfaces/mcp-device.interface';
import { numberToStringBidirectional } from '../../../common/utils/string-hash.util';
import { decodeDeviceSn } from '../../device/device.utils';
import { CicDeviceCategory } from '../../mcp/enums/device-category.enum';
import { ObjectMapping } from '../../../database/models/object-mapping.model';
import { GasDeviceWithMapping } from '../entities/gas-device.interface';
import { WhereOptions } from 'sequelize';
import { CompanyService } from 'src/modules/company/services/company.service';

@Injectable()
export class GasSensorPullService implements DeviceFetchService {
  private readonly logger = new Logger(GasSensorPullService.name);

  constructor(
    @InjectModel(GasSensor)
    private readonly deviceRepo: typeof GasSensor,
    private readonly paginationService: PaginationService,
    private readonly deviceMapper: GasSensorDeviceMapper,
    private readonly companyService: CompanyService,
  ) {}

  async getDevices(
    query: QueryDevicesDto,
  ): Promise<PaginationResult<McpDevice>> {
    const additionalWhere: WhereOptions = {};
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
      if (decoded.category4S !== CicDeviceCategory.CONFINED_SPACE) {
        throw new BadRequestException(
          'Device does not belong to gas sensors (confined-space)',
        );
      }
      additionalWhere.device_id = decoded.deviceSn;
    }

    // Custom pagination with includes for object_mapping relation
    const pageNum = query.pageNum ?? 1;
    const pageSize = query.pageSize ?? 10;
    const offset = (pageNum - 1) * pageSize;
    const limit = pageSize;

    const { rows: records, count: totalCount } =
      await this.deviceRepo.findAndCountAll({
        where: additionalWhere,
        limit,
        offset,
        order: [['updated_at', 'DESC']],
        include: [
          {
            model: ObjectMapping,
            as: 'object_mapping',
            required: false,
          },
        ],
      });

    // Transform GasSensor entities to GasDeviceWithMapping format
    const devicesWithMapping: GasDeviceWithMapping[] = records.map((record) => {
      const device = record.toJSON ? record.toJSON() : record;
      const objectMapping = device.object_mapping;
      return {
        device_id: device.device_id,
        company_code: device.company_code,
        alias: device.alias,
        name: device.name,
        created_at: device.created_at,
        updated_at: device.updated_at,
        longitude: objectMapping?.longitude ?? null,
        latitude: objectMapping?.latitude ?? null,
      };
    });

    const list: McpDevice[] =
      await this.deviceMapper.toCreate(devicesWithMapping);

    return {
      list,
      totalCount,
      pageSize,
      pageNum,
    };
  }

  async getDeviceBySn(deviceSn: string, siteId: string): Promise<McpDevice> {
    let rawSn = deviceSn;
    try {
      const decoded = decodeDeviceSn(deviceSn);
      if (decoded.category4S !== CicDeviceCategory.CONFINED_SPACE) {
        throw new BadRequestException(
          'Device does not belong to gas sensors (confined-space)',
        );
      }
      rawSn = decoded.deviceSn;
    } catch (error) {
      this.logger.debug(
        `GasSensor getDeviceBySn fallback to raw SN: ${deviceSn}`,
      );
    }

    const record = await this.deviceRepo.findOne({
      where: { device_id: rawSn, company_code: siteId },
      include: [
        {
          model: ObjectMapping,
          as: 'object_mapping',
          required: false,
        },
      ],
    });

    if (!record) {
      throw new BadRequestException(`Gas sensor device ${deviceSn} not found`);
    }

    // Transform GasSensor entity to GasDeviceWithMapping format
    const device = record.toJSON ? record.toJSON() : record;
    const objectMapping = device.object_mapping;
    const deviceWithMapping: GasDeviceWithMapping = {
      device_id: device.device_id,
      company_code: device.company_code,
      alias: device.alias,
      name: device.name,
      created_at: device.created_at,
      updated_at: device.updated_at,
      parent_type: objectMapping?.parent_type ?? null,
      longitude: objectMapping?.longitude ?? null,
      latitude: objectMapping?.latitude ?? null,
    };

    const [mapped] = await this.deviceMapper.toCreate(deviceWithMapping);
    return mapped;
  }
}
