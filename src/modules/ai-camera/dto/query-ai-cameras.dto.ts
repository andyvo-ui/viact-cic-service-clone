import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsNumber, IsOptional, Max, Min } from 'class-validator';
import { QueryWithSiteIdAndPaginationDto } from '../../../common/dto/pagination-query.dto';

export class QueryAiCamerasDto extends QueryWithSiteIdAndPaginationDto {
  @ApiPropertyOptional({
    description: 'Machine Type',
    example: 152,
  })
  @IsOptional()
  @IsNumber()
  @Min(1)
  @Max(1000)
  machineType?: number;
}
