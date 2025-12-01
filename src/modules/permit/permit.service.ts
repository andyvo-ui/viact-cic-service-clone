import {
  Inject,
  Injectable,
  Logger,
  NotFoundException,
  OnModuleInit,
} from '@nestjs/common';
import { Permit } from './entities/permit.entity';
import { InjectModel } from '@nestjs/sequelize';
import { QueryCicPermitDto } from './dto/query-cic-permit.dto';
import { numberToStringBidirectional } from '../../common/utils/string-hash.util';
import { CicPermitDto } from './dto/cic-permit.dto';
import { getViactPermitStatus } from './util';
import { Op } from 'sequelize';
import { QueryWithSiteIdAndTimeAndPaginationDto } from '../../common/dto/pagination-query.dto';
import { PermitLog } from './entities/permit_log.entity';
import { CicPermitAlertDto } from './dto/cic-permit-alert.dto';
import { QueryCicPermitAlertHandlingStatusDto } from './dto/query-cic-permit-alert-handling-status.dto';
import { DotAiService } from '../../common/services/dot-ai.service';
import type { IMessageQueueService } from '../../common/interfaces/message-queue.interface';
import { CmpOAuthService } from '../../common/services/cmp-oauth.service';

@Injectable()
export class PermitService implements OnModuleInit {
  private readonly logger = new Logger(PermitService.name);

  constructor(
    @InjectModel(Permit)
    private readonly permitRepository: typeof Permit,
    @InjectModel(PermitLog)
    private readonly permitLogRepository: typeof PermitLog,
    private readonly dotAiService: DotAiService,
    @Inject('IMessageQueueService')
    private readonly messageQueueService: IMessageQueueService,
    private readonly cmpOAuthService: CmpOAuthService,
  ) {}

  async onModuleInit(): Promise<void> {
    const permitQueueName: string = this.messageQueueService.getQueueName(
      'cic.permit.permits.push',
    );
    const permitDeletingQueueName: string =
      this.messageQueueService.getQueueName('cic.permit.permits.delete');
    const permitAlertQueueName: string = this.messageQueueService.getQueueName(
      'cic.permit.alerts.push',
    );

    await this.messageQueueService.subscribe(
      {
        queue: permitQueueName,
      },
      async (message) => {
        await this.handlePermitPushMessage(message);
      },
    );

    await this.messageQueueService.subscribe(
      {
        queue: permitDeletingQueueName,
      },
      async (message) => {
        await this.handlePermitDeletingMessage(message);
      },
    );

    await this.messageQueueService.subscribe(
      {
        queue: permitAlertQueueName,
      },
      async (message) => {
        await this.handlePermitAlertPushMessage(message);
      },
    );
  }

  private async handlePermitPushMessage(message: {
    content: Buffer;
    fields: Record<string, unknown>;
    properties: Record<string, unknown>;
  }): Promise<void> {
    try {
      const content = JSON.parse(message.content.toString()) as Permit[];

      if (content.length === 0) {
        return;
      }

      // Call CMP API to create/update measurement
      await this.cmpOAuthService.callApi(
        'api/v1.0.0/measurementTypes/E_Permit/addEpermit',
        'POST',
        content.map((permit) => CicPermitDto.fromEntity(permit)),
      );

      this.logger.log(
        `handlePermitPushMessage successfully: ${content.map((permit) => permit.pId).join(',')}`,
      );
    } catch (error) {
      this.logger.error(
        `Error handlePermitPushMessage: ${
          error instanceof Error ? error.message : 'Unknown error'
        }`,
      );
      throw error;
    }
  }

  private async handlePermitDeletingMessage(message: {
    content: Buffer;
    fields: Record<string, unknown>;
    properties: Record<string, unknown>;
  }): Promise<void> {
    try {
      const content = JSON.parse(message.content.toString()) as Permit;

      await this.cmpOAuthService.callApi(
        `api/v1.0.0/measurementTypes/E_Permit/deleteEpermit/${content.pId}`,
        'DELETE',
      );

      this.logger.log(
        `handlePermitDeletingMessage successfully: ${content.pId}`,
      );
    } catch (error) {
      this.logger.error(
        `Error handlePermitDeletingMessage: ${error instanceof Error ? error.message : 'Unknown error'}`,
      );
      throw error;
    }
  }

  private async handlePermitAlertPushMessage(message: {
    content: Buffer;
    fields: Record<string, unknown>;
    properties: Record<string, unknown>;
  }): Promise<void> {
    try {
      const content = JSON.parse(
        message.content.toString(),
      ) as unknown as PermitLog[];

      if (content.length === 0) {
        return;
      }

      // Call CMP API to create/update measurement
      await this.cmpOAuthService.callApi(
        'api/v1.0.0/measurementTypes/E_Permit/alerts',
        'POST',
        content.map((permitLog) => CicPermitAlertDto.fromEntity(permitLog)),
      );

      this.logger.log(
        `handlePermitAlertPushMessage successfully: ${content.map((permitLog) => permitLog.id).join(',')}`,
      );
    } catch (error) {
      this.logger.error(
        `Error handlePermitAlertPushMessage: ${
          error instanceof Error ? error.message : 'Unknown error'
        }`,
      );
      throw error;
    }
  }

  async getPermitPdf(pId: string): Promise<Buffer> {
    try {
      const permit = await this.permitRepository.findOne({
        where: {
          pId,
        },
      });
      if (!permit) {
        throw new NotFoundException('Permit not found');
      }
      // return the PDF file from api DOT_AI_URL/permits/${pId}/pdf, this api return a pdf file
      const pdfFile = await this.dotAiService.get<ArrayBuffer>(
        `api/permit/external/${permit.id}/pdf`,
        {
          responseType: 'arraybuffer',
        },
      );
      return Buffer.from(pdfFile);
    } catch (error) {
      this.logger.error(`Error getPermitPdf: ${error}`);
      throw error;
    }
  }

  async queryPermits(query: QueryCicPermitDto) {
    try {
      const {
        siteId,
        cicSiteId,
        pageSize,
        pageNum,
        status,
        startTime,
        endTime,
      } = query;
      const whereClause: Record<string, unknown> = {};
      if (siteId) {
        whereClause.company_code =
          siteId || numberToStringBidirectional(cicSiteId ?? 0);
      }

      if (status) {
        whereClause.status = getViactPermitStatus(status);
      }

      if (startTime || endTime) {
        const timestampCondition: Record<string | symbol, unknown> = {};
        if (startTime) {
          timestampCondition[Op.gte as unknown as string] = startTime;
        }

        if (endTime) {
          timestampCondition[Op.lte as unknown as string] = endTime;
        }
        whereClause.created_at = timestampCondition;
      }

      const { count, rows } = await this.permitRepository.findAndCountAll({
        where: whereClause,
        limit: pageSize,
        offset: (pageNum - 1) * pageSize,
        order: [['created_at', 'DESC']],
      });

      return {
        list: rows.map((permit) => CicPermitDto.fromEntity(permit)),
        totalCount: count,
        pageSize: pageSize,
        pageNum: pageNum,
      };
    } catch (error) {
      this.logger.error(`Error queryPermits: ${error}`);
      throw error;
    }
  }

  async queryAlerts(query: QueryWithSiteIdAndTimeAndPaginationDto) {
    try {
      const { siteId, cicSiteId, pageSize, pageNum, startTime, endTime } =
        query;
      const whereClause: Record<string, unknown> = {};
      const whereClausePermit: Record<string, unknown> = {};
      if (siteId) {
        whereClausePermit.company_code =
          siteId || numberToStringBidirectional(cicSiteId ?? 0);
      }

      if (startTime || endTime) {
        const timestampCondition: Record<string | symbol, unknown> = {};
        if (startTime) {
          timestampCondition[Op.gte as unknown as string] = new Date(
            startTime,
          ).getTime();
        }

        if (endTime) {
          timestampCondition[Op.lte as unknown as string] = new Date(
            endTime,
          ).getTime();
        }
        whereClause.timestamps = timestampCondition;
      }

      const { count, rows } = await this.permitLogRepository.findAndCountAll({
        where: whereClause,
        include: [
          {
            model: Permit,
            as: 'permit',
            where: whereClausePermit,
            attributes: ['id', 'company_code', 'pId', 'name', 'valid_end_time'],
          },
        ],
        limit: pageSize,
        offset: (pageNum - 1) * pageSize,
        order: [['timestamps', 'DESC']],
      });

      return {
        list: rows.map((permitLog) => CicPermitAlertDto.fromEntity(permitLog)),
        totalCount: count,
        pageSize: pageSize,
        pageNum: pageNum,
      };
    } catch (error) {
      this.logger.error(`Error queryAlerts: ${error}`);
      throw error;
    }
  }

  async queryPermitAlertHandlingStatuses(
    _query: QueryCicPermitAlertHandlingStatusDto,
  ) {
    try {
      return Promise.resolve({
        list: [],
        totalCount: 0,
        pageSize: _query.pageSize,
        pageNum: _query.pageNum,
      });
    } catch (error) {
      this.logger.error(`Error queryPermitAlertHandlingStatuses: ${error}`);
      throw error;
    }
  }
}
