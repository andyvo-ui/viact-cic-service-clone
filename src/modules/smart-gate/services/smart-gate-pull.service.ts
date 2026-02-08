import { SmartGateAlertMapper } from './../mappers/smart-gate-alert.mapper';
import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { WhereOptions } from 'sequelize';
import { InjectModel } from '@nestjs/sequelize';
import { PaginationService } from '../../../common/services/pagination.service';
import { SmartGateEventLog } from '../entities/smart-gate-event-log.entity';
import { SmartGateDevice } from '../entities/smart-gate-device.entity';
import { SmartGateDeviceMapper } from '../mappers/smart-gate-device.mapper';
import { DeviceFetchService } from '../../device/services/device-fetch.service';
import { QueryDevicesDto } from '../../device/dto/device-query.dto';
import { McpDevice } from '../../mcp/interfaces/mcp-device.interface';
import type { PaginationResult } from '../../../common/services/pagination.service';
import { CompanyService } from 'src/modules/company/services/company.service';

@Injectable()
export class SmartGatePullService implements DeviceFetchService {
  private readonly logger = new Logger(SmartGatePullService.name);

  constructor(
    @InjectModel(SmartGateDevice)
    private readonly smartGateDeviceRepository: typeof SmartGateDevice,
    @InjectModel(SmartGateEventLog)
    private readonly smartGateEventLogRepository: typeof SmartGateEventLog,
    private readonly paginationService: PaginationService,
    private readonly smartGateAlertMapper: SmartGateAlertMapper,
    private readonly smartGateDeviceMapper: SmartGateDeviceMapper,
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
      additionalWhere.imei = query.deviceSn;
    }

    const pagination =
      await this.paginationService.paginateWithDto<SmartGateDevice>(
        this.smartGateDeviceRepository,
        query,
        additionalWhere,
        ['updated_at', 'DESC'],
        'updated_at',
      );

    const list: McpDevice[] = await this.smartGateDeviceMapper.toCreate(
      pagination.list,
    );

    return {
      ...pagination,
      list,
    };
  }

  async getDeviceBySn(deviceSn: string, siteId: string): Promise<McpDevice> {
    const record = await this.smartGateDeviceRepository.findOne({
      where: { imei: deviceSn, company_code: siteId },
    });

    if (!record) {
      throw new NotFoundException(
        `Lock and Key device with SN ${deviceSn} not found`,
      );
    }

    const [device] = await this.smartGateDeviceMapper.toCreate(record);

    return device;
  }
}
