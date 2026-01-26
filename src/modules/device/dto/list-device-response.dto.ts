import { DeviceDto } from './get-device-response.dto';
import { PaginationResponseDto } from '../../../common/dto/pagination-response.dto';
import { ApiProperty } from '@nestjs/swagger';
import { ApiResponse } from 'src/common/interceptors/transform.interceptor';
import { Expose, Type } from 'class-transformer';

export class DeviceListDto extends PaginationResponseDto<DeviceDto> {
  @ApiProperty({
    description: 'List of devices',
    type: DeviceDto,
  })
  @Expose()
  @Type(() => DeviceDto)
  declare list: DeviceDto[];
}

export class ListDeviceResponseDto implements ApiResponse<DeviceListDto> {
  @ApiProperty({
    description: 'List of devices',
    type: DeviceListDto,
  })
  declare data: DeviceListDto;

  @ApiProperty({
    description: 'Message',
    type: String,
  })
  declare msg: string;

  @ApiProperty({
    description: 'Code',
    type: Number,
  })
  declare code: number;
}
