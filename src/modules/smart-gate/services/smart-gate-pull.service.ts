import { SmartGateAlertMapper } from './../mappers/smart-gate-alert.mapper';
import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { Op, WhereOptions } from 'sequelize';
import { InjectModel } from '@nestjs/sequelize';
import { PaginationResponseDto } from '../../../common/dto/pagination-response.dto';
import { PaginationService } from '../../../common/services/pagination.service';
import { CicSmartGateAlertDto } from '../dto/cic-ai-smart-gate-alert.dto';
import { QueryWithSiteIdAndTimeAndPaginationDto } from '../../../common/dto/pagination-query.dto';
import { SmartGateEventLog } from '../entities/smart-gate-event-log.entity';
import { SmartGateDevice } from '../entities/smart-gate-device.entity';
import { SmartGateDeviceMapper } from '../mappers/smart-gate-device.mapper';
import { DeviceFetchService } from '../../device/device-fetch.service';
import { CicDeviceCategory } from '../../mcp/enums/device-category.enum';
import { QueryDevicesDto } from '../../device/dto/device-query.dto';
import { McpDevice } from '../../mcp/interfaces/mcp-device.interface';
import type { PaginationResult } from '../../../common/services/pagination.service';
import { numberToStringBidirectional } from '../../../common/utils/string-hash.util';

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
  ) {}

  /**
   * Query Alerts
   * @param query Query parameters
   * @returns Pagination response of CIC Alert DTOs
   */
  async queryAlerts(
    query: QueryWithSiteIdAndTimeAndPaginationDto,
  ): Promise<PaginationResponseDto<CicSmartGateAlertDto>> {
    try {
      const { siteId, pageSize, pageNum, startTime, endTime } = query;
      const whereClause: Record<string, unknown> = {};
      if (startTime || endTime) {
        const timestampCondition: Record<string | symbol, unknown> = {};
        if (startTime) {
          timestampCondition[Op.gte as unknown as string] = startTime;
        }

        if (endTime) {
          timestampCondition[Op.lte as unknown as string] = endTime;
        }
        whereClause.timestamp = timestampCondition;
      }

      const { count, rows } =
        await this.smartGateEventLogRepository.findAndCountAll({
          where: whereClause,
          order: [['timestamp', 'DESC']],
          limit: pageSize,
          offset: (pageNum - 1) * pageSize,
          include: [
            {
              model: SmartGateDevice,
              as: 'device',
              where: {
                company_code: siteId,
              },
              attributes: ['id', 'company_code', 'sn', 'imei'],
            },
          ],
        });

      const list = await this.smartGateAlertMapper.toAlert(rows);

      return {
        list,
        totalCount: count,
        pageSize: query.pageSize,
        pageNum: query.pageNum,
      };
    } catch (error) {
      this.logger.error(`Error queryAiCameraAlerts: ${error}`);
      throw error;
    }
  }

  // Device fetch implementations for Device-004/005
  getCategory(): CicDeviceCategory {
    return CicDeviceCategory.LOCK_KEY;
  }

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

  async getDeviceBySn(deviceSn: string): Promise<McpDevice> {
    const record = await this.smartGateDeviceRepository.findOne({
      where: { imei: deviceSn },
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
