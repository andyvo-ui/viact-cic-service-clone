import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import { Op, WhereOptions } from 'sequelize';
import { Monitor } from '../entities/monitor.entity';
import { InjectModel } from '@nestjs/sequelize';
import { PaginationResponseDto } from '../../../common/dto/pagination-response.dto';
import { PaginationService } from '../../../common/services/pagination.service';
import { CicAiCameraMeasurementDto } from '../dto/cic-ai-camera-measurement.dto';
import { QueryAiCameraMeasurementsDto } from '../dto/query-ai-camera-measurements.dto';
import Detection from '../entities/detection.entity';
import { CicAiCameraAlertDto } from '../dto/cic-ai-camera-alert.dto';
import { QueryWithSiteIdAndTimeAndPaginationDto } from '../../../common/dto/pagination-query.dto';
import { CicAiCameraAlertVideoDto } from '../dto/cic-ai-camera-alert-video.dto';
import { QueryAiCameraAlertVideosDto } from '../dto/query-ai-camera-alert-videos.dto';
import { QueryAiCameraAlertHandlingStatusDto } from '../dto/query-ai-camera-alert-handling-status.dto';
import { CicAiCameraAlertHandlingStatusDto } from '../dto/cic-ai-camera-alert-handling-status.dto';
import { numberToStringBidirectional } from '../../../common/utils/string-hash.util';
import { AiCameraAlertMapper } from '../mappers/ai-camera-alert.mapper';
import { Company } from '../../company/models/company';
import { DeviceFetchService } from '../../device/device-fetch.service';
import { CicDeviceCategory } from '../../mcp/enums/device-category.enum';
import { QueryDevicesDto } from '../../device/dto/device-query.dto';
import { McpDevice } from '../../mcp/interfaces/mcp-device.interface';
import type { PaginationResult } from '../../../common/services/pagination.service';
import { AiCameraDeviceMapper } from '../mappers/ai-camera-device.mapper';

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

  /**
   * Query AI camera measurements
   * @param query Query parameters
   * @returns Pagination response of CIC AI camera measurement DTOs
   */
  async queryAiCameraMeasurements(
    query: QueryAiCameraMeasurementsDto,
  ): Promise<PaginationResponseDto<CicAiCameraMeasurementDto>> {
    try {
      return Promise.resolve({
        list: [],
        totalCount: 0,
        pageSize: query.pageSize,
        pageNum: query.pageNum,
      });
    } catch (error) {
      this.logger.error(`Error queryAiCameraMeasurements: ${error}`);
      throw error;
    }
  }

  /**
   * Query AI camera alerts
   * @param query Query parameters
   * @returns Pagination response of CIC AI camera alert DTOs
   */
  async queryAiCameraAlerts(
    query: QueryWithSiteIdAndTimeAndPaginationDto,
  ): Promise<PaginationResponseDto<CicAiCameraAlertDto>> {
    try {
      const { siteId, cicSiteId, pageSize, pageNum, startTime, endTime } =
        query;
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

      const { count, rows } = await this.detectionRepository.findAndCountAll({
        where: whereClause,
        order: [['timestamp', 'DESC']],
        limit: pageSize,
        offset: (pageNum - 1) * pageSize,
        include: [
          {
            model: Monitor,
            as: 'monitor',
            where: {
              company_code:
                siteId || numberToStringBidirectional(cicSiteId ?? 0),
            },
            attributes: ['id', 'company_code', 'sn'],
          },
          {
            model: Company,
            as: 'company',
            attributes: ['company_code', 'cic_site_id'],
            required: false,
          },
        ],
      });

      const list = this.aiCameraAlertMapper.toAlert(
        rows,
      ) as unknown as CicAiCameraAlertDto[];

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

  /**
   * Query AI camera alert videos
   * @param query Query parameters
   * @returns Pagination response of CIC AI camera alert video DTOs
   */
  async queryAiCameraAlertVideos(
    query: QueryAiCameraAlertVideosDto,
  ): Promise<PaginationResponseDto<CicAiCameraAlertVideoDto>> {
    try {
      const { siteId, cicSiteId, alertId } = query;
      if (!siteId && !cicSiteId) {
        return Promise.resolve({
          list: [],
          totalCount: 0,
          pageSize: query.pageSize,
          pageNum: query.pageNum,
        });
      }

      const whereClause: Record<string, unknown> = {};

      if (alertId) {
        whereClause.id = alertId;
      }
      if (query.startTime || query.endTime) {
        const timestampCondition: Record<string | symbol, unknown> = {};
        if (query.startTime) {
          timestampCondition[Op.gte as unknown as string] = query.startTime;
        }
        if (query.endTime) {
          timestampCondition[Op.lte as unknown as string] = query.endTime;
        }
        whereClause.timestamp = timestampCondition;
      }

      const { count, rows } = await this.detectionRepository.findAndCountAll({
        where: whereClause,
        order: [['timestamp', 'DESC']],
        limit: query.pageSize,
        offset: (query.pageNum - 1) * query.pageSize,
        attributes: ['id', 'timestamp', 'video_url'],
        include: [
          {
            model: Monitor,
            as: 'monitor',
            where: {
              company_code:
                siteId || numberToStringBidirectional(cicSiteId ?? 0),
            },
            attributes: ['id'],
          },
        ],
      });

      const list = rows.map((detection) =>
        CicAiCameraAlertVideoDto.fromEntity(detection),
      );

      return {
        list,
        totalCount: count,
        pageSize: query.pageSize,
        pageNum: query.pageNum,
      };
    } catch (error) {
      this.logger.error(`Error queryAiCameraAlertVideos: ${error}`);
      throw error;
    }
  }

  /**
   * Query AI camera alert handling status
   * @param query Query parameters
   * @returns Pagination response of CIC AI camera alert handling status DTOs
   */
  async queryAiCameraAlertHandlingStatus(
    query: QueryAiCameraAlertHandlingStatusDto,
  ): Promise<PaginationResponseDto<CicAiCameraAlertHandlingStatusDto>> {
    try {
      return Promise.resolve({
        list: [],
        totalCount: 0,
        pageSize: query.pageSize,
        pageNum: query.pageNum,
      });
    } catch (error) {
      this.logger.error(`Error queryAiCameraAlertHandlingStatus: ${error}`);
      throw error;
    }
  }

  // Device fetch implementations for Device-004/005
  getCategory(): CicDeviceCategory {
    return CicDeviceCategory.AI_MONITORING;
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
      additionalWhere.id = query.deviceSn;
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

  async getDeviceBySn(deviceSn: string): Promise<McpDevice> {
    const record = await this.monitorRepository.findOne({
      where: { id: deviceSn },
    });

    if (!record) {
      throw new Error(`AI Monitoring device with SN ${deviceSn} not found`);
    }

    const [device] = await this.aiCameraDeviceMapper.toCreate(record);

    return device;
  }
}
