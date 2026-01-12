import { Module } from '@nestjs/common';
import { McpService } from './mcp.service';
import { CmpOAuthService } from './cmp-oauth.service';
import { SequelizeModule } from '@nestjs/sequelize';
import { CicMcpClient } from './entities/cic-mcp-client.entity';
import { McpLogService } from './services/mcp-log.service';

@Module({
  imports: [SequelizeModule.forFeature([CicMcpClient])],
  providers: [McpService, CmpOAuthService, McpLogService],
  exports: [McpService, CmpOAuthService, McpLogService],
})
export class MCPModule {}
