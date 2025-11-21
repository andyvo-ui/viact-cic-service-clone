import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, MaxLength } from 'class-validator';
import { QueryWithSiteIdAndTimeAndPaginationDto } from '../../../common/dto/pagination-query.dto';

export class QueryAiCameraAlertHandlingStatusDto extends QueryWithSiteIdAndTimeAndPaginationDto {
  @ApiPropertyOptional({
    description: 'Alert ID',
    example: '40384093844',
  })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  alertId?: string;
}
