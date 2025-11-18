import { Exclude, Expose } from 'class-transformer';
import { ApiProperty } from '@nestjs/swagger';

/**
 * Gas Meter Event Response DTO
 */
@Exclude()
export class GasMeterEventResponseDto {
  @ApiProperty({
    description: 'Event ID',
    example: 'event-123',
  })
  @Expose()
  id: string;

  @ApiProperty({
    description: 'Date last seen in UTC',
    example: '2025-01-17T10:30:00Z',
  })
  @Expose()
  date_last_seen_utc: Date | string;

  @ApiProperty({
    description: 'Serial number',
    example: 'SN123456',
  })
  @Expose()
  sn: string;

  @ApiProperty({
    description: 'Company code',
    example: 'COMP001',
  })
  @Expose()
  company_code: string;

  @ApiProperty({
    description: 'H2S reading',
    example: 0.5,
    nullable: true,
  })
  @Expose()
  h2s_reading: number | null;

  @ApiProperty({
    description: 'CO reading',
    example: 10.2,
    nullable: true,
  })
  @Expose()
  co_reading: number | null;

  @ApiProperty({
    description: 'O2 reading',
    example: 20.5,
    nullable: true,
  })
  @Expose()
  o2_reading: number | null;

  @ApiProperty({
    description: 'LEL reading',
    example: 5.0,
    nullable: true,
  })
  @Expose()
  lel_reading: number | null;

  @ApiProperty({
    description: 'CH4 reading',
    example: 2.5,
    nullable: true,
  })
  @Expose()
  ch4_reading: number | null;

  @ApiProperty({
    description: 'CO2 reading',
    example: 400.0,
    nullable: true,
  })
  @Expose()
  co2_reading: number | null;

  @ApiProperty({
    description: 'PM2.5 reading',
    example: 15.0,
    nullable: true,
  })
  @Expose()
  pm25_reading: number | null;

  @ApiProperty({
    description: 'Temperature reading',
    example: 25.5,
    nullable: true,
  })
  @Expose()
  temperature_reading: number | null;

  @ApiProperty({
    description: 'CH2O reading',
    example: 0.1,
  })
  @Expose()
  ch2o_reading: number;

  @ApiProperty({
    description: 'Humidity reading',
    example: 60,
  })
  @Expose()
  humidity_reading: number;

  @ApiProperty({
    description: 'SO2 reading',
    example: 0.05,
    nullable: true,
  })
  @Expose()
  so2_reading: number | null;

  @ApiProperty({
    description: 'Offline reading',
    example: 'N',
    nullable: true,
  })
  @Expose()
  offline_reading: string | null;

  @ApiProperty({
    description: 'LEL M reading',
    example: 'Y',
    nullable: true,
  })
  @Expose()
  lel_m_reading: string | null;
}
