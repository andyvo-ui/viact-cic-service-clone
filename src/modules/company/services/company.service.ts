import { Injectable } from '@nestjs/common';
import { Company } from '../models/company';
import { InjectModel } from '@nestjs/sequelize';
import { ICompany } from '../interfaces/company.interface';
import { Op, WhereOptions } from 'sequelize';
import { PaginationResponseDto } from '../../../common/dto/pagination-response.dto';
import { QueryWithPaginationDto } from '../../../common/dto/pagination-query.dto';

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

  async findAllBasic(
    query: QueryWithPaginationDto,
    filter?: WhereOptions<Company>,
  ): Promise<PaginationResponseDto<ICompany>> {
    const { pageNum, pageSize } = query;
    const { rows, count } = await this.CompanyModel.findAndCountAll({
      where: filter,
      limit: pageSize,
      offset: (pageNum - 1) * pageSize,
    });

    return {
      list: rows.map((row) => row.toJSON()),
      totalCount: count,
      pageSize,
      pageNum,
    };
  }

  async findByCicSiteId(cicSiteId: number): Promise<ICompany | null> {
    return this.CompanyModel.findOne({
      where: { cic_site_id: cicSiteId },
      raw: true,
      attributes: ['company_code', 'name', 'cic_site_id'],
    });
  }
}
