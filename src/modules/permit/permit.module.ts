import { Module } from '@nestjs/common';
import { PermitController } from './permit.controller';
import { PermitService } from './permit.service';
import { SequelizeModule } from '@nestjs/sequelize';
import { Permit } from './entities/permit.entity';
import { PermitTemplate } from './entities/permit_template.entity';
import { PermitCategory } from './entities/permit_category.entity';
import { PermitUser } from './entities/permit_user.entity';
import { PermitLog } from './entities/permit_log.entity';
import { MCPModule } from '../mcp/mcp.module';

@Module({
  imports: [
    SequelizeModule.forFeature([
      Permit,
      PermitTemplate,
      PermitCategory,
      PermitUser,
      PermitLog,
    ]),
    MCPModule,
  ],
  controllers: [PermitController],
  providers: [PermitService],
})
export class PermitModule {}
