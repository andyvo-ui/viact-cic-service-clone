import { Body, Controller, Post, UnauthorizedException } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse } from '@nestjs/swagger';
import { AuthService } from './auth.service';
import { TokenRequestDto } from './dto/token-request.dto';
import { TokenResponseDto } from './dto/token-response.dto';

@ApiTags('Auth')
@Controller('oauth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('token')
  @ApiOperation({
    description: 'TOKEN-001 Get Access Token (client_credentials)',
    summary:
      'This API enables secure OAuth 2.0 client_credentials grant authentication, generating bearer tokens for authorized access',
  })
  @ApiResponse({
    status: 200,
    description: 'Successfully issued token',
    type: TokenResponseDto,
  })
  @ApiResponse({
    status: 401,
    description: 'Unauthorized',
  })
  async issueToken(@Body() body: TokenRequestDto): Promise<unknown> {
    try {
      const res = await this.authService.issueToken(body);

      return res;
    } catch {
      throw new UnauthorizedException('Invalid credentials');
    }
  }
}
