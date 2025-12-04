import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsOptional, IsString, IsInt } from 'class-validator';
import { QueryWithTimeAndPaginationDto } from '../../../common/dto/pagination-query.dto';

/**
 * Query parameters for getting gas sensor measurements
 * Based on CIC API specification HW-GD-007
 */
export class QueryMeasurementsDto extends QueryWithTimeAndPaginationDto {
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
    description: 'Device SN',
    example: '0813163497',
    type: String,
  })
  @IsOptional()
  @IsString()
  deviceSn?: string;
}
