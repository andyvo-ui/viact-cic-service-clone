import { Module } from '@nestjs/common';
import { BasicInfoController } from './controllers/basic-info.controller';
import { GeneralService } from './general.service';
import { CompanyModule } from '../company/company.module';
import { TransformerService } from '../../common/services/transformer.service';
import { Category4SController } from './controllers/category4s.controller';
import { E2eReportController } from './controllers/e2e-report.controller';

@Module({
  imports: [CompanyModule],
  controllers: [BasicInfoController, Category4SController, E2eReportController],
  providers: [GeneralService, TransformerService],
})
export class GeneralModule {}
