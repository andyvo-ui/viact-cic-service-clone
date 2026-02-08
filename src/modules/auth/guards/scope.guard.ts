import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { META_SCOPES } from '../decorators/auth.decorator';
import { McpClient } from '../decorators/get-mcp-client.decorator';

@Injectable()
export class ScopeGuard implements CanActivate {
  constructor(private readonly _reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const bypassScope = process.env.UMS_AUTH_BYPASS_KEY === 'true';
    if (bypassScope) {
      return true;
    }
    const request = context.switchToHttp().getRequest<{
      mcp_client: McpClient;
    }>();
    const mcpClient: McpClient = request.mcp_client;

    if (!mcpClient) {
      return false;
    }

    const scopes: string[] = this._reflector.get<string[]>(
      META_SCOPES,
      context.getHandler(),
    );

    if (!scopes || scopes.length === 0) {
      return true;
    }

    const scopeChecks: string[] = mcpClient.scope
      .split(' ')
      .filter(Boolean)
      .reduce((pre, curr) => [...pre, curr], [] as string[]);

    return scopes.every((scope) => scopeChecks.includes(scope));
  }
}
