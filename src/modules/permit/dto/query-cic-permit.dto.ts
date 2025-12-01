import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsNumber, IsOptional, IsEnum } from 'class-validator';
import { CicPermitStatus } from '../cic.interface';
import { QueryWithSiteIdAndTimeAndPaginationDto } from '../../../common/dto/pagination-query.dto';
import { Transform } from 'class-transformer';

export class QueryCicPermitDto extends QueryWithSiteIdAndTimeAndPaginationDto {
  @ApiPropertyOptional({
    description:
      'Status: 1- Applied for, 2- Under approval, 3- Effective, 4- Cancelled, 5- Expired but not cancelled',
    enum: CicPermitStatus,
  })
  @IsOptional()
  @IsNumber()
  @IsEnum(CicPermitStatus)
  @Transform(({ value }) => Number(value))
  status?: CicPermitStatus;
}
