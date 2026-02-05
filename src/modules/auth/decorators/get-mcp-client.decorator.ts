import { createParamDecorator, ExecutionContext } from '@nestjs/common';

export interface McpClient {
  active: boolean;
  client_id: string;
  cicSiteId?: number;
  siteId: string;
  scope: string;
}

export const GetMcpClient = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): McpClient => {
    const request = ctx.switchToHttp().getRequest<{ mcp_client: McpClient }>();

    return request.mcp_client;
  },
);
