import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type, Transform } from 'class-transformer';
import {
  IsInt,
  IsOptional,
  Min,
  Max,
  IsString,
  IsISO8601,
  ValidateIf,
  IsNumber,
  MaxLength,
  IsEnum,
  IsNotEmpty,
} from 'class-validator';
import { CicDeviceCategory } from 'src/modules/mcp/enums/device-category.enum';

export class QueryWithPaginationDto {
  @ApiPropertyOptional({
    description: 'Page number (starts from 1)',
    example: 1,
    minimum: 1,
    default: 1,
    type: Number,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  pageNum: number = 1;

  @ApiPropertyOptional({
    description: 'Number of items displayed per page',
    example: 10,
    minimum: 1,
    maximum: 200,
    default: 10,
    type: Number,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(200) // Prevent Pagination DoS - limit max pageSize to 200
  pageSize: number = 10;
}

export class QueryWithSiteIdAndPaginationDto extends QueryWithPaginationDto {
  @ApiProperty({
    description: 'Category 4S',
    example: CicDeviceCategory.AI_MONITORING,
  })
  @IsNotEmpty()
  @IsEnum(CicDeviceCategory)
  category4S: CicDeviceCategory;

  @ApiProperty({
    description: 'Site ID',
    example: '1693279120646',
  })
  @IsNotEmpty()
  @IsString()
  @MaxLength(255)
  siteId: string;

  @ApiPropertyOptional({
    description: 'CIC Site ID',
    example: 123456,
  })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  cicSiteId?: number;
}

export class QueryWithTimeAndPaginationDto extends QueryWithPaginationDto {
  @ApiPropertyOptional({
    description: 'Time range for querying data - Start time',
    example: '2025-01-01T09:00:00+08:00',
    type: String,
  })
  @IsOptional()
  @IsString()
  @Transform(({ value }) => {
    // Fix: Express decodes + in query string to space
    // Replace space with + in timezone offset (e.g., " 08:00" -> "+08:00")
    if (typeof value === 'string') {
      return value.replace(/(\d{2}:\d{2}:\d{2})\s(\d{2}:\d{2})$/, '$1+$2');
    }
    return value as string | undefined;
  })
  @IsISO8601({ strict: false })
  startTime?: string;

  @ApiPropertyOptional({
    description: 'Time range for querying data - End time',
    example: '2025-01-10T09:00:00+08:00',
    type: String,
  })
  @IsOptional()
  @IsString()
  @Transform(({ value }) => {
    // Fix: Express decodes + in query string to space
    // Replace space with + in timezone offset (e.g., " 08:00" -> "+08:00")
    if (typeof value === 'string') {
      return value.replace(/(\d{2}:\d{2}:\d{2})\s(\d{2}:\d{2})$/, '$1+$2');
    }
    return value as string | undefined;
  })
  @IsISO8601({ strict: false })
  endTime?: string;
}

export class QueryWithSiteIdAndTimeAndPaginationDto extends QueryWithTimeAndPaginationDto {
  @ApiPropertyOptional({
    description: 'Site ID (at least one of siteId or cicSiteId is required)',
    example: 'XPC',
  })
  @ValidateIf((o: QueryWithSiteIdAndPaginationDto) => !o.cicSiteId)
  @IsString()
  @MaxLength(255)
  siteId?: string;

  @ApiPropertyOptional({
    description:
      'CIC Site ID (at least one of siteId or cicSiteId is required)',
    example: 123456,
  })
  @ValidateIf((o: QueryWithSiteIdAndPaginationDto) => !o.siteId)
  @Type(() => Number)
  @IsNumber()
  cicSiteId?: number;
}
