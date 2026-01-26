import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { PaginationResponseDto } from '../../../common/dto/pagination-response.dto';
import { ApiResponse } from '../../../common/interceptors/transform.interceptor';
import { ProjectStatus } from '../enum/project-status.enum';
import { Expose } from 'class-transformer';
import { LanguageResponseDto } from 'src/common/dto/language-response.dto';

export class OrgInfoDto {
  @ApiProperty({
    description: 'Vendor-defined unique site ID',
    example: '868655077658238',
  })
  @Expose()
  siteId: string;

  @ApiProperty({
    description: 'CIC Site ID',
    example: 58444354895,
  })
  @Expose()
  cicSiteId: number;

  @ApiProperty({
    description: 'Full name of the construction site',
    example: 'Foundation Project of XXX Road',
  })
  @Expose()
  fullName: string;

  @ApiProperty({
    description: 'Address in multiple languages',
    example: {
      'en-HK': '1 Austin Road, Tsim Sha Tsui',
      'zh-HK': '尖沙咀柯士甸道1號',
      'zh-CN': '尖沙咀柯士甸道1号',
    },
    type: LanguageResponseDto,
  })
  @Expose()
  address: LanguageResponseDto;

  @ApiPropertyOptional({
    description: 'Coordinate system used (e.g., WGS-84, HK1980)',
    example: 'WGS-84',
  })
  @Expose()
  coordinateSystem?: string;

  @ApiProperty({
    description: 'Longitude (string for precision)',
    example: '114.366421',
  })
  @Expose()
  longitude?: string;

  @ApiProperty({
    description: 'Latitude (string for precision)',
    example: '22.711811',
  })
  @Expose()
  latitude?: string;

  @ApiProperty({
    description:
      'Project status: 1-Preparation, 2-Under construction, 3-Suspended, 4-Completed',
    example: ProjectStatus.UNDER_CONSTRUCTION,
    enum: ProjectStatus,
  })
  @Expose()
  projectStatus: ProjectStatus;
}

export class OrgInfoListDto extends PaginationResponseDto<OrgInfoDto> {
  @ApiProperty({ type: OrgInfoDto, isArray: true })
  declare list: OrgInfoDto[];
}

export class OrgInfoResponseDto implements ApiResponse<OrgInfoListDto> {
  @ApiProperty({ description: 'Message', example: 'success' })
  declare msg: string;

  @ApiProperty({ description: 'Code', example: 10000 })
  declare code: number;

  @ApiProperty({ description: 'Data', type: OrgInfoListDto })
  declare data: OrgInfoListDto;
}
