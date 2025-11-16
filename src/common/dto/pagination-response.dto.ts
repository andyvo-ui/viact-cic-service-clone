import { ApiProperty } from '@nestjs/swagger';

export class PaginationResponseDto<T> {
  @ApiProperty({
    description: 'List of items',
    type: 'array',
  })
  list: T[];

  @ApiProperty({
    description: 'Total count of items',
    example: 215,
  })
  totalCount: number;

  @ApiProperty({
    description: 'Number of items per page',
    example: 10,
  })
  pageSize: number;

  @ApiProperty({
    description: 'Current page number',
    example: 1,
  })
  pageNum: number;
}
