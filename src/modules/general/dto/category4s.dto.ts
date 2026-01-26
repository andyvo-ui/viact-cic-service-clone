import { ApiProperty } from '@nestjs/swagger';
import { ApiResponse } from '../../../common/interceptors/transform.interceptor';
import { Expose, Type } from 'class-transformer';

export class MeasurementFieldDto {
  @ApiProperty({ description: 'Field name', example: 'heartRate' })
  @Expose()
  name: string;

  @ApiProperty({ description: 'Data type of the field', example: 'number' })
  @Expose()
  dataType: string;

  @ApiProperty({ description: 'Unit of measurement', example: '/min' })
  @Expose()
  unit: string;
}

export class Category4SDto {
  @ApiProperty({
    description: '4S category code',
    example: 'smart-monitoring-device',
  })
  @Expose()
  category4S: string;

  @ApiProperty({
    description: 'Description of the category',
    example: 'Wearable devices for worker health and safety monitoring',
  })
  @Expose()
  description: string;

  @ApiProperty({
    description: 'Measurement fields available for this category',
    type: [MeasurementFieldDto],
  })
  @Expose()
  @Type(() => MeasurementFieldDto)
  measurementFields: MeasurementFieldDto[];
}

export class Category4SListDto {
  @ApiProperty({ type: [Category4SDto] })
  @Expose()
  @Type(() => Category4SDto)
  list: Category4SDto[];
}

export class Category4SResponseDto implements ApiResponse<Category4SListDto> {
  @ApiProperty({ description: 'Message', example: 'success' })
  declare msg: string;

  @ApiProperty({ description: 'Code', example: 10000 })
  declare code: number;

  @ApiProperty({ type: Category4SListDto })
  declare data: Category4SListDto;
}
