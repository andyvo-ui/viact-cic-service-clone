import { SoftwareDto } from './get-software-response.dto';
import { PaginationResponseDto } from '../../../common/dto/pagination-response.dto';
import { ApiProperty } from '@nestjs/swagger';
import { ApiResponse } from 'src/common/interceptors/transform.interceptor';
import { Expose, Type } from 'class-transformer';

export class SoftwareListDto extends PaginationResponseDto<SoftwareDto> {
  @ApiProperty({
    description: 'List of software',
    type: SoftwareDto,
  })
  @Expose()
  @Type(() => SoftwareDto)
  declare list: SoftwareDto[];
}

export class ListSoftwareResponseDto implements ApiResponse<SoftwareListDto> {
  @ApiProperty({
    description: 'List of software',
    type: SoftwareListDto,
  })
  declare data: SoftwareListDto;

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
