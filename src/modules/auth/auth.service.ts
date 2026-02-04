import { HttpService } from '@nestjs/axios';
import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { firstValueFrom } from 'rxjs';
import { TokenRequestDto } from './dto/token-request.dto';
import { McpClient } from './decorators/get-mcp-client.decorator';

@Injectable()
export class AuthService {
  constructor(
    private readonly httpService: HttpService,
    private readonly configService: ConfigService,
  ) {}

  private getUmsHost(): string {
    const host = this.configService.get<string>('ums.host');
    if (!host) {
      throw new Error('UMS host is not configured');
    }
    return host;
  }

  async issueToken(dto: TokenRequestDto): Promise<unknown> {
    const umsHost = this.getUmsHost();
    const url = `${umsHost}/api/v1/clients/token`;
    const params = new URLSearchParams();
    params.append('client_id', dto.client_id);
    params.append('client_secret', dto.client_secret);
    params.append('grant_type', dto.grant_type || 'client_credentials');

    const { data }: { data: unknown } = await firstValueFrom(
      this.httpService.post(url, params, {
        headers: {
          'content-type': 'application/x-www-form-urlencoded',
        },
      }),
    );
    return data;
  }

  async validateToken(accessToken: string): Promise<McpClient | null> {
    const umsHost = this.getUmsHost();
    const url = `${umsHost}/api/v1/clients/validate`;

    const { data }: { data: unknown } = await firstValueFrom(
      this.httpService.post(
        url,
        {
          access_token: accessToken,
        },
        {
          headers: {
            authorization: `Bearer ${accessToken}`,
          },
        },
      ),
    );

    return data as McpClient | null;
  }
}
