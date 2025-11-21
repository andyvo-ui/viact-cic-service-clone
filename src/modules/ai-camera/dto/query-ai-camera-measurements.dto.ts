import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, MaxLength } from 'class-validator';
import { QueryWithSiteIdAndTimeAndPaginationDto } from '../../../common/dto/pagination-query.dto';

export class QueryAiCameraMeasurementsDto extends QueryWithSiteIdAndTimeAndPaginationDto {
  @ApiPropertyOptional({
    description: 'Device Serial Number',
    example: 'ac0003a0551',
  })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  deviceSn?: string;
}
