import {
  Column,
  CreatedAt,
  Model,
  Table,
  UpdatedAt,
} from 'sequelize-typescript';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { ICompany } from '../interfaces/company.interface';

@Table({
  modelName: 'companies',
})
export class Company extends Model implements ICompany {
  @ApiProperty()
  @Column
  company_code: string;

  @ApiProperty()
  @Column
  name: string;

  @ApiPropertyOptional()
  @Column
  cic_site_id?: number;

  @ApiPropertyOptional()
  @CreatedAt
  @Column
  created_at?: Date;

  @ApiPropertyOptional()
  @UpdatedAt
  @Column
  updated_at?: Date;
}
