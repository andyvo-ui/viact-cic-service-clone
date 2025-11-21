import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsOptional, IsString, IsInt } from 'class-validator';
import { QueryWithTimeAndPaginationDto } from '../../../common/dto/pagination-query.dto';

export class QueryDevicesDto extends QueryWithTimeAndPaginationDto {
  @ApiPropertyOptional({
    description: 'Site ID, either cicSiteId or siteId is required',
    example: '1693279120646',
    type: String,
  })
  @IsOptional()
  @IsString()
  siteId?: string;

  @ApiPropertyOptional({
    description: 'cicSiteId, either cicSiteId or siteId is required',
    example: 438493849,
    type: Number,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  cicSiteId?: number;

  @ApiPropertyOptional({
    description: 'Phone number',
    example: '98765432',
    type: String,
  })
  @IsOptional()
  @IsString()
  phone?: string;

  @ApiPropertyOptional({
    description: 'Device SN',
    example: 'SN3203920390239',
    type: String,
  })
  @IsOptional()
  @IsString()
  deviceSn?: string;
}
