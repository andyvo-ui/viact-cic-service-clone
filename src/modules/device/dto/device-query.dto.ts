import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsOptional, IsString } from 'class-validator';
import { CicDeviceCategory } from '../../mcp/enums/device-category.enum';
import { QueryWithSiteIdAndTimeAndPaginationDto } from '../../../common/dto/pagination-query.dto';

export class QueryDevicesDto extends QueryWithSiteIdAndTimeAndPaginationDto {
  @ApiProperty({
    description: '4S device category',
    enum: CicDeviceCategory,
  })
  @IsEnum(CicDeviceCategory)
  category4S: CicDeviceCategory;

  @ApiPropertyOptional({
    description: 'Filter by device serial number',
    example: 'SN-8655078237',
  })
  @IsOptional()
  @IsString()
  deviceSn?: string;
}
