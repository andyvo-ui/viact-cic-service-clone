import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsOptional, IsString, IsInt } from 'class-validator';
import { QueryWithSiteIdAndTimeAndPaginationDto } from '../../../common/dto/pagination-query.dto';

export class QueryMeasurementsDto extends QueryWithSiteIdAndTimeAndPaginationDto {
  @ApiPropertyOptional({
    description: 'Device SN',
    example: '791405004873',
    type: String,
  })
  @IsOptional()
  @IsString()
  deviceSn?: string;
}
