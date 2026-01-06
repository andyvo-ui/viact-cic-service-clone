import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsOptional, IsString } from 'class-validator';

export class TokenRequestDto {
  @ApiProperty({ example: 'client-id-123' })
  @IsString()
  @IsNotEmpty()
  client_id: string;

  @ApiProperty({ example: 'client-secret-123' })
  @IsString()
  @IsNotEmpty()
  client_secret: string;

  @ApiProperty({ example: 'client_credentials', default: 'client_credentials' })
  @IsString()
  @IsOptional()
  grant_type: string = 'client_credentials';
}
