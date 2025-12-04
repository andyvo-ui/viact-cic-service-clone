import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsOptional, IsString, IsInt } from 'class-validator';
import { QueryWithTimeAndPaginationDto } from '../../../common/dto/pagination-query.dto';

/**
 * Query parameters for getting gas sensor alerts
 * Based on CIC API specification HW-GD-008
 */
export class QueryAlertsDto extends QueryWithTimeAndPaginationDto {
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
    example: 54458493849,
    type: Number,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  cicSiteId?: number;

  @ApiPropertyOptional({
    description: 'Device SN',
    example: 'ac0003a0456',
    type: String,
  })
  @IsOptional()
  @IsString()
  deviceSn?: string;

  @ApiPropertyOptional({
    description: 'Alert Type (1-11, 9999)',
    example: 1,
    type: Number,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  alertType?: number;
}
