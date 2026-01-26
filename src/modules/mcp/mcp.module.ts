import { Module } from '@nestjs/common';
import { SequelizeModule } from '@nestjs/sequelize';
import { CicMcpClient } from './entities/cic-mcp-client.entity';
import { McpLogService } from './services/mcp-log.service';
import { CmpOAuthService } from './services/cmp-oauth.service';
import { McpService } from './services/mcp.service';

@Module({
  imports: [SequelizeModule.forFeature([CicMcpClient])],
  providers: [McpService, CmpOAuthService, McpLogService],
  exports: [McpService, CmpOAuthService, McpLogService],
})
export class MCPModule {}
