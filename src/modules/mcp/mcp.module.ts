import { Module } from '@nestjs/common';
import { McpService } from './mcp.service';
import { CmpOAuthService } from './cmp-oauth.service';
import { SequelizeModule } from '@nestjs/sequelize';
import { CicMcpClient } from './entities/cic-mcp-client.entity';

@Module({
  imports: [SequelizeModule.forFeature([CicMcpClient])],
  providers: [McpService, CmpOAuthService],
  exports: [McpService, CmpOAuthService],
})
export class MCPModule {}
