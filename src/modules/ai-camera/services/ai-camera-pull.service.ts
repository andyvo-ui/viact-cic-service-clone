import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import { literal, Op, WhereOptions } from 'sequelize';
import { Monitor } from '../entities/monitor.entity';
import { InjectModel } from '@nestjs/sequelize';
import { PaginationService } from '../../../common/services/pagination.service';
import Detection from '../entities/detection.entity';
import { numberToStringBidirectional } from '../../../common/utils/string-hash.util';
import { AiCameraAlertMapper } from '../mappers/ai-camera-alert.mapper';
import { DeviceFetchService } from '../../device/services/device-fetch.service';
import { QueryDevicesDto } from '../../device/dto/device-query.dto';
import { McpDevice } from '../../mcp/interfaces/mcp-device.interface';
import type { PaginationResult } from '../../../common/services/pagination.service';
import { AiCameraDeviceMapper } from '../mappers/ai-camera-device.mapper';
import { CicDeviceCategory } from 'src/modules/mcp/enums/device-category.enum';
import { decodeDeviceSn } from 'src/modules/device/device.utils';
import { CompanySettingService } from '../../company/services/company-setting.service';
import { CompanyService } from 'src/modules/company/services/company.service';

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
    private readonly companyService: CompanyService,
    private readonly companySettingService: CompanySettingService,
  ) {}

  async getDevices(
    query: QueryDevicesDto,
  ): Promise<PaginationResult<McpDevice>> {
    const additionalWhere: WhereOptions = {};
    let companyCode: string;

    if (query.siteId) {
      companyCode = query.siteId;
      additionalWhere.company_code = companyCode;
    } else if (query.cicSiteId) {
      const company = await this.companyService.findByCicSiteId(
        query.cicSiteId,
      );
      if (!company) {
        throw new BadRequestException('Company not found');
      }
      companyCode = company?.company_code;
      additionalWhere.company_code = companyCode;
    } else {
      throw new BadRequestException('Either siteId or cicSiteId is required');
    }

    if (query.deviceSn) {
      const decoded = decodeDeviceSn(query.deviceSn);
      additionalWhere.id = decoded.deviceSn;
    }

    const towerCraneSubEngines =
      await this.companySettingService.getCameraAISubEngines(
        companyCode,
        'danger-zone-tower-crane',
      );
    const dlSubEngines = await this.companySettingService.getCameraAISubEngines(
      companyCode,
      'danger-zone-dl',
    );

    const enginesCondition = this.buildEnginesWhereForCategory(
      query.category4S,
      towerCraneSubEngines,
      dlSubEngines,
    );
    const finalWhere: WhereOptions = enginesCondition
      ? { ...additionalWhere, [Op.and]: [enginesCondition] }
      : additionalWhere;

    const pagination = await this.paginationService.paginateWithDto<Monitor>(
      this.monitorRepository,
      query,
      finalWhere,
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

  /**
   * Build WHERE condition on monitors.engines (JSON) for the requested category.
   * Uses company_settings sub_engines; empty monitor engines => ai-monitoring.
   */
  private buildEnginesWhereForCategory(
    category4S: CicDeviceCategory,
    towerCraneSubEngines: string[],
    dlSubEngines: string[],
  ): ReturnType<typeof literal> | null {
    const escapeJsonForSql = (s: string) => s.replace(/'/g, "''");
    if (category4S === CicDeviceCategory.TOWER_CRANE) {
      if (towerCraneSubEngines.length === 0) {
        return literal('0 = 1');
      }
      const json = escapeJsonForSql(JSON.stringify(towerCraneSubEngines));
      return literal(`JSON_OVERLAPS(engines, '${json}')`);
    }
    if (category4S === CicDeviceCategory.MOBILE_PLANT_OPERATION) {
      if (dlSubEngines.length === 0) {
        return literal('0 = 1');
      }
      const json = escapeJsonForSql(JSON.stringify(dlSubEngines));
      return literal(`JSON_OVERLAPS(engines, '${json}')`);
    }
    if (category4S === CicDeviceCategory.AI_MONITORING) {
      const towerJson =
        towerCraneSubEngines.length > 0
          ? escapeJsonForSql(JSON.stringify(towerCraneSubEngines))
          : '[]';
      const dlJson =
        dlSubEngines.length > 0
          ? escapeJsonForSql(JSON.stringify(dlSubEngines))
          : '[]';
      return literal(
        `(JSON_LENGTH(engines) = 0 OR engines = '[]' OR NOT JSON_OVERLAPS(engines, '${towerJson}')) AND (NOT JSON_OVERLAPS(engines, '${dlJson}'))`,
      );
    }
    return null;
  }

  async getDeviceBySn(deviceSn: string, siteId: string): Promise<McpDevice> {
    const record = await this.monitorRepository.findOne({
      where: { id: deviceSn, company_code: siteId },
    });

    if (!record) {
      throw new Error(`AI Monitoring device with SN ${deviceSn} not found`);
    }

    const [device] = await this.aiCameraDeviceMapper.toCreate(record);

    return device;
  }
}
