import { Inject, Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { CicAiCameraDto } from './dto/cic-ai-camera.dto';
import { Op } from 'sequelize';
import { Monitor } from './entities/monitor.entity';
import { InjectModel } from '@nestjs/sequelize';
import { QueryAiCamerasDto } from './dto/query-ai-cameras.dto';
import { PaginationResponseDto } from '../../common/dto/pagination-response.dto';
import {
  PaginationService,
  PaginationResult,
} from '../../common/services/pagination.service';
import { CicAiCameraMeasurementDto } from './dto/cic-ai-camera-measurement.dto';
import { QueryAiCameraMeasurementsDto } from './dto/query-ai-camera-measurements.dto';
import Detection from './entities/detection.entity';
import { CicAiCameraAlertDto } from './dto/cic-ai-camera-alert.dto';
import {
  QueryWithSiteIdAndPaginationDto,
  QueryWithSiteIdAndTimeAndPaginationDto,
} from '../../common/dto/pagination-query.dto';
import { CicAiCameraAlertVideoDto } from './dto/cic-ai-camera-alert-video.dto';
import { QueryAiCameraAlertVideosDto } from './dto/query-ai-camera-alert-videos.dto';
import { CicAiCameraAlertLicensePlateDto } from './dto/cic-ai-camera-alert-license-plate.dto';
import { CicAiCameraAlertHandlingStatusDto } from './dto/cic-ai-camera-alert-handling-status.dto';
import { QueryAiCameraAlertHandlingStatusDto } from './dto/query-ai-camera-alert-handling-status.dto';
import type { IMessageQueueService } from '../../common/interfaces/message-queue.interface';
import { CmpOAuthService } from '../../common/services/cmp-oauth.service';
import { numberToStringBidirectional } from '../../common/utils/string-hash.util';

@Injectable()
export class AiMonitoringService implements OnModuleInit {
  private readonly logger = new Logger(AiMonitoringService.name);

  constructor(
    @InjectModel(Monitor)
    private readonly monitorRepository: typeof Monitor,
    @InjectModel(Detection)
    private readonly detectionRepository: typeof Detection,
    private readonly paginationService: PaginationService,
    @Inject('IMessageQueueService')
    private readonly messageQueueService: IMessageQueueService,
    private readonly cmpOAuthService: CmpOAuthService,
  ) {}

  async onModuleInit(): Promise<void> {
    const aiCameraDevicePushQueueName: string =
      this.messageQueueService.getQueueName('cic.ai_camera.devices.push');
    const aiCameraMeasurementPushQueueName: string =
      this.messageQueueService.getQueueName('cic.ai_camera.measurements.push');
    const aiCameraAlertPushQueueName: string =
      this.messageQueueService.getQueueName('cic.ai_camera.alerts.push');
    const aiCameraAlertVideoPushQueueName: string =
      this.messageQueueService.getQueueName('cic.ai_camera.alert_videos.push');
    const aiCameraAlertLicensePlatePushQueueName: string =
      this.messageQueueService.getQueueName(
        'cic.ai_camera.alert_license_plates.push',
      );
    const aiCameraAlertHandlingStatusPushQueueName: string =
      this.messageQueueService.getQueueName(
        'cic.ai_camera.alert_handling_statuses.push',
      );

    await this.messageQueueService.subscribe(
      {
        queue: aiCameraDevicePushQueueName,
        // RabbitMQ specific options (may not be supported by other implementations)
        durable: true, // Queue survives broker restart
        enableRetry: true, // Enable retry logic with draft queue (RabbitMQ specific)
        maxRetryCount: 3, // Maximum 3 retry attempts before moving to draft queue (RabbitMQ specific)
        draftQueueSuffix: 'draft', // Move failed messages to cic.ai_camera.devices.push.draft (RabbitMQ specific)
      },
      async (message) => {
        await this.handleAiCameraDevicePushMessage(message);
      },
    );

    await this.messageQueueService.subscribe(
      {
        queue: aiCameraMeasurementPushQueueName,
        // RabbitMQ specific options (may not be supported by other implementations)
        durable: true, // Queue survives broker restart
        enableRetry: true, // Enable retry logic with draft queue (RabbitMQ specific)
        maxRetryCount: 3, // Maximum 3 retry attempts before moving to draft queue (RabbitMQ specific)
        draftQueueSuffix: 'draft', // Move failed messages to cic.ai_camera.measurements.push.draft (RabbitMQ specific)
      },
      async (message) => {
        await this.handleAiCameraMeasurementPushMessage(message);
      },
    );
    await this.messageQueueService.subscribe(
      {
        queue: aiCameraAlertPushQueueName,
        // RabbitMQ specific options (may not be supported by other implementations)
        durable: true, // Queue survives broker restart
        enableRetry: true, // Enable retry logic with draft queue (RabbitMQ specific)
        maxRetryCount: 3, // Maximum 3 retry attempts before moving to draft queue (RabbitMQ specific)
        draftQueueSuffix: 'draft', // Move failed messages to cic.ai_camera.alerts.push.draft (RabbitMQ specific)
      },
      async (message) => {
        await this.handleAiCameraAlertPushMessage(message);
      },
    );
    await this.messageQueueService.subscribe(
      {
        queue: aiCameraAlertVideoPushQueueName,
        // RabbitMQ specific options (may not be supported by other implementations)
        durable: true, // Queue survives broker restart
        enableRetry: true, // Enable retry logic with draft queue (RabbitMQ specific)
        maxRetryCount: 3, // Maximum 3 retry attempts before moving to draft queue (RabbitMQ specific)
        draftQueueSuffix: 'draft', // Move failed messages to cic.ai_camera.alert_videos.push.draft (RabbitMQ specific)
      },
      async (message) => {
        await this.handleAiCameraAlertVideoPushMessage(message);
      },
    );
    await this.messageQueueService.subscribe(
      {
        queue: aiCameraAlertLicensePlatePushQueueName,
        // RabbitMQ specific options (may not be supported by other implementations)
        durable: true, // Queue survives broker restart
        enableRetry: true, // Enable retry logic with draft queue (RabbitMQ specific)
        maxRetryCount: 3, // Maximum 3 retry attempts before moving to draft queue (RabbitMQ specific)
        draftQueueSuffix: 'draft', // Move failed messages to cic.ai_camera.alert_license_plates.push.draft (RabbitMQ specific)
      },
      async (message) => {
        await this.handleAiCameraAlertLicensePlatePushMessage(message);
      },
    );
    await this.messageQueueService.subscribe(
      {
        queue: aiCameraAlertHandlingStatusPushQueueName,
        // RabbitMQ specific options (may not be supported by other implementations)
        durable: true, // Queue survives broker restart
        enableRetry: true, // Enable retry logic with draft queue (RabbitMQ specific)
        maxRetryCount: 3, // Maximum 3 retry attempts before moving to draft queue (RabbitMQ specific)
        draftQueueSuffix: 'draft', // Move failed messages to cic.ai_camera.alert_handling_statuses.push.draft (RabbitMQ specific)
      },
      async (message) => {
        await this.handleAiCameraAlertHandlingStatusPushMessage(message);
      },
    );

    this.logger.log(
      `Subscribed to queues: ${aiCameraDevicePushQueueName}, ${aiCameraMeasurementPushQueueName}, ${aiCameraAlertPushQueueName}, ${aiCameraAlertVideoPushQueueName}, ${aiCameraAlertLicensePlatePushQueueName}, ${aiCameraAlertHandlingStatusPushQueueName}`,
    );
  }

  private async handleAiCameraDevicePushMessage(message: {
    content: Buffer;
    fields: Record<string, unknown>;
    properties: Record<string, unknown>;
  }): Promise<void> {
    try {
      const content = CicAiCameraDto.fromEntity(
        JSON.parse(message.content.toString()) as Monitor,
      );

      // Call CMP API to create/update device
      await this.cmpOAuthService.callApi(
        '/api/v1.0.0/measurementTypes/AI_Monitoring/devices',
        'POST',
        content,
      );

      this.logger.log(
        `handleAiCameraDevicePushMessage successfully: ${content.deviceSn}`,
      );
    } catch (error) {
      this.logger.error(
        `Error handleAiCameraDevicePushMessage: ${
          error instanceof Error ? error.message : 'Unknown error'
        }`,
      );
      throw error;
    }
  }

  private async handleAiCameraMeasurementPushMessage(message: {
    content: Buffer;
    fields: Record<string, unknown>;
    properties: Record<string, unknown>;
  }): Promise<void> {
    try {
      const content = CicAiCameraMeasurementDto.fromEntity(
        JSON.parse(message.content.toString()) as unknown as any,
      );

      // Call CMP API to create/update measurement
      await this.cmpOAuthService.callApi(
        '/api/v1.0.0/measurementTypes/AI_Monitoring/measurements',
        'POST',
        content,
      );

      this.logger.log(
        `handleAiCameraMeasurementPushMessage successfully: ${content.deviceSn}`,
      );
    } catch (error) {
      this.logger.error(
        `Error handleAiCameraMeasurementPushMessage: ${
          error instanceof Error ? error.message : 'Unknown error'
        }`,
      );
      throw error;
    }
  }

  private async handleAiCameraAlertPushMessage(message: {
    content: Buffer;
    fields: Record<string, unknown>;
    properties: Record<string, unknown>;
  }): Promise<void> {
    try {
      const content = CicAiCameraAlertDto.fromEntity(
        JSON.parse(message.content.toString()) as unknown as any,
      );

      // Call CMP API to create/update alert
      await this.cmpOAuthService.callApi(
        '/api/v1.0.0/measurementTypes/AI_Monitoring/alerts',
        'POST',
        content,
      );

      this.logger.log(
        `handleAiCameraAlertPushMessage successfully: ${content.deviceSn}`,
      );
    } catch (error) {
      this.logger.error(
        `Error handleAiCameraAlertPushMessage: ${
          error instanceof Error ? error.message : 'Unknown error'
        }`,
      );
      throw error;
    }
  }

  private async handleAiCameraAlertVideoPushMessage(message: {
    content: Buffer;
    fields: Record<string, unknown>;
    properties: Record<string, unknown>;
  }): Promise<void> {
    try {
      const content = CicAiCameraAlertVideoDto.fromEntity(
        JSON.parse(message.content.toString()) as unknown as any,
      );

      // Call CMP API to create/update alert video
      await this.cmpOAuthService.callApi(
        '/api/v1.0.0/measurementTypes/AI_Monitoring/alertMedias',
        'POST',
        content,
      );

      this.logger.log(
        `handleAiCameraAlertVideoPushMessage successfully: ${content.alertId}`,
      );
    } catch (error) {
      this.logger.error(
        `Error handleAiCameraAlertVideoPushMessage: ${
          error instanceof Error ? error.message : 'Unknown error'
        }`,
      );
      throw error;
    }
  }

  private async handleAiCameraAlertLicensePlatePushMessage(message: {
    content: Buffer;
    fields: Record<string, unknown>;
    properties: Record<string, unknown>;
  }): Promise<void> {
    try {
      const content = CicAiCameraAlertLicensePlateDto.fromEntity(
        JSON.parse(message.content.toString()) as unknown as any,
      );

      // Call CMP API to create/update alert license plate
      await this.cmpOAuthService.callApi(
        '/api/v1.0.0/measurementTypes/AI_Monitoring/alertLicensePlates',
        'POST',
        content,
      );

      this.logger.log(
        `handleAiCameraAlertLicensePlatePushMessage successfully: ${content.licensePlateNumber}`,
      );
    } catch (error) {
      this.logger.error(
        `Error handleAiCameraAlertLicensePlatePushMessage: ${
          error instanceof Error ? error.message : 'Unknown error'
        }`,
      );
      throw error;
    }
  }

  private async handleAiCameraAlertHandlingStatusPushMessage(message: {
    content: Buffer;
    fields: Record<string, unknown>;
    properties: Record<string, unknown>;
  }): Promise<void> {
    try {
      const content = CicAiCameraAlertHandlingStatusDto.fromEntity(
        JSON.parse(message.content.toString()) as unknown as any,
      );

      // Call CMP API to create/update alert handling status
      await this.cmpOAuthService.callApi(
        '/api/v1.0.0/measurementTypes/AI_Monitoring/alertHandlingStatuses',
        'POST',
        content,
      );

      this.logger.log(
        `handleAiCameraAlertHandlingStatusPushMessage successfully: ${content.alertId}`,
      );
    } catch (error) {
      this.logger.error(
        `Error handleAiCameraAlertHandlingStatusPushMessage: ${
          error instanceof Error ? error.message : 'Unknown error'
        }`,
      );
      throw error;
    }
  }

  /**
   * Insert if deviceSn not exists, update if exists
   * @param cicAiDevicesDto Array of CIC AI device DTOs
   * @returns Array of CIC AI device DTOs
   */
  async assertAiCameras(devices: CicAiCameraDto[]) {
    try {
      const existingDevices = await this.monitorRepository.findAll({
        where: {
          sn: {
            [Op.in]: devices.map((device) => device.deviceSn),
          },
        },
      });

      const existingDeviceSnSet = new Set(
        existingDevices.map((device) => device.sn),
      );

      const devicesToUpdate = devices.filter((device) =>
        existingDeviceSnSet.has(device.deviceSn),
      );

      const _oldDevices = await this.monitorRepository.findAll({
        where: {
          sn: {
            [Op.in]: devicesToUpdate.map((device) => device.deviceSn),
          },
        },
      });

      // return oldDevices.map((device) => CicAiCameraDto.fromEntity(device));
      return Promise.resolve();
    } catch (error) {
      this.logger.error('Error asserting AI devices', error);
      throw error;
    }
  }

  /**
   * Query AI cameras
   * @param query Query parameters
   * @returns Pagination response of CIC AI camera DTOs
   */
  async queryAiCameras(
    query: QueryAiCamerasDto,
  ): Promise<PaginationResponseDto<CicAiCameraDto>> {
    try {
      const { siteId, cicSiteId, machineType, pageSize, pageNum } = query;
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
   * Insert camera measurements
   * @param measurements Array of CIC AI camera measurement DTOs
   * @returns void
   */
  insertAiCameraMeasurements(
    _measurements: CicAiCameraMeasurementDto[],
  ): Promise<void> {
    try {
      return Promise.resolve();
    } catch (error) {
      this.logger.error(`Error insertAiCameraMeasurements: ${error}`);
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
   * Insert AI camera alerts
   * @param alerts Array of CIC AI camera alert DTOs
   * @returns void
   */
  async insertAiCameraAlerts(_alerts: CicAiCameraAlertDto[]): Promise<void> {
    try {
      return Promise.resolve();
    } catch (error) {
      this.logger.error(`Error insertAiCameraAlerts: ${error}`);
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
        ],
      });

      const list = rows.map((detection) =>
        CicAiCameraAlertDto.fromEntity(detection),
      );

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
   * Insert AI camera alert videos
   * @param cicAiAlertVideosDto Array of CIC AI camera alert video DTOs
   * @returns void
   */
  async insertAiCameraAlertVideos(
    cicAiAlertVideosDto: CicAiCameraAlertVideoDto[],
  ): Promise<void> {
    try {
      await this.detectionRepository.bulkCreate(
        cicAiAlertVideosDto.map(
          (dto) =>
            ({
              id: dto.alertId,
              updated_at: dto.pushTime, // Note: choose updated_at or timestamp for pushTime
              video_url: dto.videoUrl,
            }) as Detection,
        ),
      );

      return Promise.resolve();
    } catch (error) {
      this.logger.error(`Error insertAiCameraAlertVideos: ${error}`);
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
   * Insert AI camera alert license plate
   * @param cicAiAlertLicensePlateDto Array of CIC AI camera alert license plate DTOs
   * @returns void
   */
  async insertAiCameraAlertLicensePlate(
    _cicAiAlertLicensePlateDto: CicAiCameraAlertLicensePlateDto[],
  ): Promise<void> {
    try {
      return Promise.resolve();
    } catch (error) {
      this.logger.error(`Error insertAiCameraAlertLicensePlate: ${error}`);
      throw error;
    }
  }

  /**
   * Insert AI camera alert handling status
   * @param cicAiAlertHandlingStatusDto Array of CIC AI camera alert handling status DTOs
   * @returns void
   */
  async insertAiCameraAlertHandlingStatus(
    _cicAiAlertHandlingStatusDto: CicAiCameraAlertHandlingStatusDto[],
  ): Promise<void> {
    try {
      return Promise.resolve();
    } catch (error) {
      this.logger.error(`Error insertAiCameraAlertHandlingStatus: ${error}`);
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
