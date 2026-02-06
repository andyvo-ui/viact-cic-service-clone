import { Injectable } from '@nestjs/common';
import { OrgInfoDto } from './dto/org-info.dto';
import {
  Category4SResponseDto,
  Category4SDto,
  MeasurementFieldDto,
} from './dto/category4s.dto';
import { CicDeviceCategory } from '../mcp/enums/device-category.enum';
import { CompanyService } from '../company/services/company.service';
import { ProjectStatus } from './enum/project-status.enum';
import { QueryWithPaginationDto } from '../../common/dto/pagination-query.dto';
import { ICompany } from '../company/interfaces/company.interface';
import { PaginationResult } from 'src/common/services/pagination.service';

@Injectable()
export class GeneralService {
  constructor(private readonly companyService: CompanyService) {}

  async getOrgInfoList(
    query: QueryWithPaginationDto,
    siteId: string,
  ): Promise<PaginationResult<OrgInfoDto>> {
    const result = await this.companyService.findAllBasic(query, {
      company_code: siteId,
    });
    const companies: ICompany[] = result.list;
    const { totalCount, pageSize, pageNum } = result;

    const list: OrgInfoDto[] = companies.map((company) => ({
      siteId: company.company_code,
      cicSiteId: company.cic_site_id ?? 0,
      fullName: company.name,
      address: {
        'en-HK': company.address ?? '',
        'zh-HK': company.address ?? '',
        'zh-CN': company.address ?? '',
      },
      coordinateSystem: 'WGS-84',
      longitude: '',
      latitude: '',
      projectStatus: ProjectStatus.UNDER_CONSTRUCTION,
    }));

    return {
      list,
      totalCount,
      pageSize,
      pageNum,
    };
  }

  getCategory4S(): Category4SResponseDto {
    const list: Category4SDto[] = Object.values(CicDeviceCategory).map(
      (category) => ({
        category4S: category,
        description: this.getCategoryDescription(category),
        measurementFields: this.getMeasurementFields(category),
      }),
    );

    return {
      code: 10000,
      msg: 'success',
      data: { list },
    };
  }

  private getMeasurementFields(
    category: CicDeviceCategory,
  ): MeasurementFieldDto[] {
    switch (category) {
      case CicDeviceCategory.SMART_MONITORING_DEVICE:
        return [
          { name: 'heartRate', dataType: 'number', unit: '/min' },
          { name: 'bodyTemperature', dataType: 'number', unit: 'Cel' },
          { name: 'location', dataType: 'object', unit: '{lat, long}' },
          { name: 'onlineStatus', dataType: 'boolean', unit: '-' },
          { name: 'systolic', dataType: 'number', unit: 'mm[Hg]' },
          { name: 'diastolic', dataType: 'number', unit: 'mm[Hg]' },
          { name: 'battery', dataType: 'number', unit: '%' },
          { name: 'signalStrength', dataType: 'number', unit: '%' },
        ];
      case CicDeviceCategory.CONFINED_SPACE:
        return [
          { name: 'temperature', dataType: 'number', unit: 'Cel' },
          { name: 'o2', dataType: 'number', unit: '%VOL' },
          { name: 'pm10', dataType: 'number', unit: 'ug/m3' },
          { name: 'pm25', dataType: 'number', unit: 'ug/m3' },
          { name: 'h2s', dataType: 'number', unit: 'ppm' },
          { name: 'co', dataType: 'number', unit: 'ppm' },
          { name: 'co2', dataType: 'number', unit: 'ppm' },
          { name: 'ch4', dataType: 'number', unit: '%VOL' },
          { name: 'lel', dataType: 'number', unit: '%LEL' },
          { name: 'humidity', dataType: 'number', unit: '%RH' },
          { name: 'Illuminance', dataType: 'number', unit: 'Lux' },
          { name: 'windSpeed', dataType: 'number', unit: 'm/s' },
        ];
      case CicDeviceCategory.TOWER_CRANE:
        return [
          { name: 'location', dataType: 'object', unit: '{lat, long}' },
          { name: 'onlineStatus', dataType: 'boolean', unit: '-' },
        ];
      case CicDeviceCategory.MOBILE_PLANT_OPERATION:
        return [
          { name: 'location', dataType: 'object', unit: '{lat, long}' },
          { name: 'onlineStatus', dataType: 'boolean', unit: '-' },
          { name: 'workingStatus', dataType: 'boolean', unit: '-' },
          { name: 'handbrakeStatus', dataType: 'boolean', unit: '-' },
        ];
      case CicDeviceCategory.AI_MONITORING:
        return [
          { name: 'location', dataType: 'object', unit: '{lat, long}' },
          { name: 'onlineStatus', dataType: 'boolean', unit: '-' },
        ];
      case CicDeviceCategory.LOCK_KEY:
        return [
          { name: 'lockEvent', dataType: 'string', unit: '-' },
          { name: 'battery', dataType: 'number', unit: '%' },
          { name: 'signalStrength', dataType: 'number', unit: '%' },
        ];
      case CicDeviceCategory.SCAFFOLD_COUPLER:
        return [
          { name: 'location', dataType: 'object', unit: 'deg' },
          { name: 'battery', dataType: 'string', unit: '%' },
        ];
      default:
        return [];
    }
  }

  private getCategoryDescription(category: CicDeviceCategory): string {
    switch (category) {
      case CicDeviceCategory.AI_MONITORING:
        return 'AI monitoring devices (video-based detection)';
      case CicDeviceCategory.SMART_MONITORING_DEVICE:
        return 'Wearable devices for worker health and safety monitoring';
      case CicDeviceCategory.TOWER_CRANE:
        return 'Tower crane monitoring devices';
      case CicDeviceCategory.MOBILE_PLANT_OPERATION:
        return 'Mobile plant operation monitoring';
      case CicDeviceCategory.CONFINED_SPACE:
        return 'Confined space safety monitoring';
      case CicDeviceCategory.LOCK_KEY:
        return 'Smart lock and key devices';
      case CicDeviceCategory.SCAFFOLD_COUPLER:
        return 'Scaffold coupler monitoring';
      case CicDeviceCategory.MEWP:
        return 'Mobile elevating work platforms monitoring';
      case CicDeviceCategory.SMART_GATE:
        return 'Smart gate / access control devices';
      case CicDeviceCategory.OTHERS:
      default:
        return 'Other categories';
    }
  }
}
