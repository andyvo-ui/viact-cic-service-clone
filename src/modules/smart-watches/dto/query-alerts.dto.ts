import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsOptional, IsString, IsInt, Min, Max } from 'class-validator';
import { QueryWithTimeAndPaginationDto } from '../../../common/dto/pagination-query.dto';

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
    example: 438493849,
    type: Number,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  cicSiteId?: number;

  @ApiPropertyOptional({
    description: 'Device SN',
    example: 'SN3203920390239',
    type: String,
  })
  @IsOptional()
  @IsString()
  deviceSn?: string;

  @ApiPropertyOptional({
    description: 'Alert Type',
    example: 2,
    type: Number,
    enum: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11],
    enumName: 'AlertType',
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(11)
  alertType?: number;
}
