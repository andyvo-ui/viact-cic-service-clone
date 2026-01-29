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
import { PermitPullService } from './services/permit-pull.service';
import { PermitPushService } from './services/permit-push.service';
import { PermitSoftwareMapper } from './mappers/permit-software.mapper';
import { PermitAlertMapper } from './mappers/permit-alert.mapper';
import { CompanyModule } from '../company/company.module';
import { PaginationService } from '../../common/services/pagination.service';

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
    CompanyModule,
  ],
  controllers: [PermitController],
  providers: [
    PermitService,
    PermitPullService,
    PermitPushService,
    PermitSoftwareMapper,
    PermitAlertMapper,
    PaginationService,
  ],
  exports: [PermitService, PermitPullService],
})
export class PermitModule {}
