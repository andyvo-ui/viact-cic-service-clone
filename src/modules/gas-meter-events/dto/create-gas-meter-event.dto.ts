import {
  IsNotEmpty,
  IsOptional,
  IsString,
  IsNumber,
  IsDateString,
  MaxLength,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';

export class CreateGasMeterEventDto {
  @ApiProperty({
    description: 'Event ID',
    example: 'event-123',
  })
  @IsNotEmpty()
  @IsString()
  id: string;

  @ApiProperty({
    description: 'Date last seen in UTC',
    example: '2025-01-17T10:30:00Z',
  })
  @IsNotEmpty()
  @IsDateString()
  date_last_seen_utc: string;

  @ApiProperty({
    description: 'Serial number',
    example: 'SN123456',
  })
  @IsNotEmpty()
  @IsString()
  @MaxLength(255)
  sn: string;

  @ApiProperty({
    description: 'Company code',
    example: 'COMP001',
  })
  @IsNotEmpty()
  @IsString()
  @MaxLength(255)
  company_code: string;

  @ApiPropertyOptional({
    description: 'H2S reading',
    example: 0.5,
    type: Number,
  })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  h2s_reading?: number | null;

  @ApiPropertyOptional({
    description: 'CO reading',
    example: 10.2,
    type: Number,
  })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  co_reading?: number | null;

  @ApiPropertyOptional({
    description: 'O2 reading',
    example: 20.5,
    type: Number,
  })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  o2_reading?: number | null;

  @ApiPropertyOptional({
    description: 'LEL reading',
    example: 5.0,
    type: Number,
  })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  lel_reading?: number | null;

  @ApiPropertyOptional({
    description: 'CH4 reading',
    example: 2.5,
    type: Number,
  })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  ch4_reading?: number | null;

  @ApiPropertyOptional({
    description: 'CO2 reading',
    example: 400.0,
    type: Number,
  })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  co2_reading?: number | null;

  @ApiPropertyOptional({
    description: 'PM2.5 reading',
    example: 15.0,
    type: Number,
  })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  pm25_reading?: number | null;

  @ApiPropertyOptional({
    description: 'Temperature reading',
    example: 25.5,
    type: Number,
  })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  temperature_reading?: number | null;

  @ApiPropertyOptional({
    description: 'CH2O reading',
    example: 0.1,
    type: Number,
  })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  ch2o_reading?: number;

  @ApiPropertyOptional({
    description: 'Humidity reading',
    example: 60,
    type: Number,
  })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  humidity_reading?: number;

  @ApiPropertyOptional({
    description: 'SO2 reading',
    example: 0.05,
    type: Number,
  })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  so2_reading?: number | null;

  @ApiPropertyOptional({
    description: 'Offline reading',
    example: 'N',
  })
  @IsOptional()
  @IsString()
  offline_reading?: string | null;

  @ApiPropertyOptional({
    description: 'LEL M reading',
    example: 'Y',
  })
  @IsOptional()
  @IsString()
  lel_m_reading?: string | null;
}
