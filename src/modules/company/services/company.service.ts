import { Injectable } from '@nestjs/common';
import { Company } from '../models/company';
import { InjectModel } from '@nestjs/sequelize';
import { ICompany } from '../interfaces/company.interface';
import { Op } from 'sequelize';

@Injectable()
export class CompanyService {
  constructor(
    @InjectModel(Company)
    private readonly CompanyModel: typeof Company,
  ) {}

  async findByCompanyCode(companyCode: string): Promise<ICompany | null> {
    return this.CompanyModel.findOne({
      where: { company_code: companyCode },
      raw: true,
      attributes: ['company_code', 'name', 'cic_site_id'],
    });
  }

  async findAndMapCompanyCodeWithCicSiteId(
    companyCodes: string[],
  ): Promise<{ [key: string]: { siteId: string; cicSiteId?: number } }> {
    const companies = await this.CompanyModel.findAll({
      where: { company_code: { [Op.in]: companyCodes } },
      raw: true,
      attributes: ['cic_site_id'],
    });
    return companies.reduce((acc, company) => {
      acc[company.company_code] = {
        siteId: company.company_code,
        cicSiteId: company.cic_site_id,
      };
      return acc;
    }, {});
  }
}
