import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsOptional, IsString, IsInt } from 'class-validator';
import { QueryWithPaginationDto } from '../../../common/dto/pagination-query.dto';

/**
 * Query parameters for getting gas sensor devices
 * Based on CIC API specification HW-GD-006
 */
export class QueryDevicesDto extends QueryWithPaginationDto {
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
    example: 54548493849,
    type: Number,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  cicSiteId?: number;
}
