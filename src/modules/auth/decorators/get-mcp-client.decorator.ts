import { createParamDecorator, ExecutionContext } from '@nestjs/common';

export interface McpClient {
  active: boolean;
  client_id: string;
  cicSiteId: string;
  siteId: number;
  scope: string;
}

export const GetMcpClient = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): McpClient => {
    const request = ctx.switchToHttp().getRequest<{ mcp_client: McpClient }>();

    return request.mcp_client;
  },
);
