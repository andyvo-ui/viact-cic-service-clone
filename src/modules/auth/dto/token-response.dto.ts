import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class TokenResponseDto {
  @ApiProperty({ description: 'OAuth 2.0 access token' })
  access_token: string;

  @ApiPropertyOptional({
    description:
      'OAuth 2.0 refresh token (returned for authorization_code and refresh_token grants)',
  })
  refresh_token?: string;

  @ApiProperty({ description: 'Token type as defined by OAuth 2.0' })
  token_type: string;

  @ApiProperty({ description: 'Access token expiry in seconds' })
  expires_in: number;

  @ApiPropertyOptional({
    description: 'Granted scopes as a space-delimited string',
  })
  scope?: string;
}
