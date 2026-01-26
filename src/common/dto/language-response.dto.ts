import { ApiProperty } from '@nestjs/swagger';
import { Expose } from 'class-transformer';

export class LanguageResponseDto {
  @ApiProperty({
    description: 'Language',
    example: 'en-HK',
  })
  @Expose()
  'en-HK': string;

  @ApiProperty({
    description: 'Language',
    example: 'zh-HK',
  })
  @Expose()
  'zh-HK': string;

  @ApiProperty({
    description: 'Language',
    example: 'zh-CN',
  })
  @Expose()
  'zh-CN': string;
}
