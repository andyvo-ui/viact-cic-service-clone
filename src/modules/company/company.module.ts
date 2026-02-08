import { Module } from '@nestjs/common';
import { SequelizeModule } from '@nestjs/sequelize';
import { Company } from './models/company';
import CompanySetting from './models/company_setting';
import { CompanyService } from './services/company.service';
import { CompanySettingService } from './services/company-setting.service';

@Module({
  imports: [SequelizeModule.forFeature([Company, CompanySetting])],
  providers: [CompanyService, CompanySettingService],
  exports: [CompanyService, CompanySettingService],
})
export class CompanyModule {}
