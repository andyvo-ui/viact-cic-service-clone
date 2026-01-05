import { Injectable, Logger } from '@nestjs/common';
import { CicAiCameraDto } from '../dto/cic-ai-camera.dto';
import { Op } from 'sequelize';
import { Monitor } from '../entities/monitor.entity';
import { InjectModel } from '@nestjs/sequelize';
import { QueryAiCamerasDto } from '../dto/query-ai-cameras.dto';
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

@Injectable()
export class AiMonitoringService {
  private readonly logger = new Logger(AiMonitoringService.name);

  constructor(
    @InjectModel(Monitor)
    private readonly monitorRepository: typeof Monitor,
    @InjectModel(Detection)
    private readonly detectionRepository: typeof Detection,
    private readonly paginationService: PaginationService,
    private readonly aiCameraAlertMapper: AiCameraAlertMapper,
  ) {}

  /**
   * Query AI cameras
   * @param query Query parameters
   * @returns Pagination response of CIC AI camera DTOs
   */
  async queryAiCameras(
    query: QueryAiCamerasDto,
  ): Promise<PaginationResponseDto<CicAiCameraDto>> {
    try {
      const { siteId, cicSiteId, pageSize, pageNum } = query;
      const whereClause: Record<string, unknown> = {};

      if (siteId) {
        whereClause.company_code =
          siteId || numberToStringBidirectional(cicSiteId ?? 0);
      }

      // Note: machineType is not used for now
      // if (machineType) {
      //   whereClause.machine_type = machineType;
      // }

      const { count, rows } = await this.monitorRepository.findAndCountAll({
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

      const list = rows.map((monitor) => CicAiCameraDto.fromEntity(monitor));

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
}
