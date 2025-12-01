import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, Max, Min } from 'class-validator';
import { CicPermitStatus } from '../cic.interface';
import { QueryWithSiteIdAndTimeAndPaginationDto } from '../../../common/dto/pagination-query.dto';

export class QueryCicPermitAlertHandlingStatusDto extends QueryWithSiteIdAndTimeAndPaginationDto {
  @ApiPropertyOptional({
    description: 'Alert ID',
    enum: CicPermitStatus,
  })
  @IsOptional()
  @IsString()
  @Max(255)
  @Min(1)
  alertId: string;
}
