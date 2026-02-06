import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AuthService } from '../auth.service';
import { McpClient } from '../decorators/get-mcp-client.decorator';

@Injectable()
export class UmsAuthGuard implements CanActivate {
  constructor(
    private readonly authService: AuthService,
    private readonly reflector: Reflector,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const bypassAuth = process.env.UMS_AUTH_BYPASS_KEY === 'true';
    const request = context.switchToHttp().getRequest<Request>();
    const authHeader = request.headers['authorization'] as string | undefined;
    if (!authHeader || !authHeader.toLowerCase().startsWith('bearer ')) {
      throw new UnauthorizedException('Missing bearer token');
    }

    const token = authHeader.slice(7);

    if (bypassAuth) {
      const mockClient: McpClient = {
        active: true,
        client_id: 'cic_sp1',
        cicSiteId: 1001,
        siteId: 'XPC',
        scope: 'read write',
      };
      (request as unknown as { mcp_client: McpClient }).mcp_client = mockClient;
      return true;
    }

    try {
      const validation = await this.authService.validateToken(token);
      if (!validation || validation.active !== true) {
        throw new UnauthorizedException('Invalid token');
      }
      (request as unknown as { mcp_client: McpClient }).mcp_client = validation;
      return true;
    } catch (error) {
      throw new UnauthorizedException(
        error instanceof Error ? error.message : 'Unauthorized',
      );
    }
  }
}
