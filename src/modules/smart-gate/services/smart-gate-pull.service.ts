import { SmartGateAlertMapper } from './../mappers/smart-gate-alert.mapper';
import { Injectable, Logger } from '@nestjs/common';
import { CicAiSmartGateDto } from '../dto/cic-ai-smart-gate-device.dto';
import { Op } from 'sequelize';
import { InjectModel } from '@nestjs/sequelize';
import { PaginationResponseDto } from '../../../common/dto/pagination-response.dto';
import { PaginationService } from '../../../common/services/pagination.service';
import { CicSmartGateAlertDto } from '../dto/cic-ai-smart-gate-alert.dto';
import {
  QueryWithSiteIdAndPaginationDto,
  QueryWithSiteIdAndTimeAndPaginationDto,
} from '../../../common/dto/pagination-query.dto';
import { SmartGateEventLog } from '../entities/smart-gate-event-log.entity';
import { SmartGateDevice } from '../entities/smart-gate-device.entity';
import { SmartGateDeviceMapper } from '../mappers/smart-gate-device.mapper';

@Injectable()
export class SmartGatePullService {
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
   * Query devices
   * @param query Query parameters
   * @returns Pagination response of CIC Device DTOs
   */
  async queryDevices(
    query: QueryWithSiteIdAndPaginationDto,
  ): Promise<PaginationResponseDto<CicAiSmartGateDto>> {
    try {
      const { siteId, pageSize, pageNum } = query;
      const whereClause: Record<string, unknown> = {};

      if (siteId) {
        whereClause.company_code = siteId;
      }

      const { count, rows } =
        await this.smartGateDeviceRepository.findAndCountAll({
          where: whereClause,
          order: [['created_at', 'DESC']],
          limit: pageSize,
          offset: (pageNum - 1) * pageSize,
          attributes: [
            'id',
            'company_code',
            'sn',
            'name',
            'connection_uri',
            'location',
            'description',
            'created_at',
          ],
        });

      const list = await this.smartGateDeviceMapper.toCreate(rows);

      return {
        list,
        totalCount: count,
        pageSize: pageSize,
        pageNum: pageNum,
      };
    } catch (error) {
      this.logger.error(`Error queryDevices: ${error}`);
      throw error;
    }
  }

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
}
