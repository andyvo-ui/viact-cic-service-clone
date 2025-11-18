import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, MaxLength } from 'class-validator';
import { QueryWithTimeAndPaginationDto } from '../../../common/dto/pagination-query.dto';

export class QueryGasMeterEventDto extends QueryWithTimeAndPaginationDto {
  @ApiPropertyOptional({
    description: 'Filter by serial number',
    example: 'SN123456',
  })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  sn?: string;

  @ApiPropertyOptional({
    description: 'Filter by company code',
    example: 'COMP001',
  })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  company_code?: string;
}
