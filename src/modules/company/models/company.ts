import {
  Column,
  CreatedAt,
  DataType,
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
  @Column({
    allowNull: true,
  })
  cic_site_id?: number;

  @ApiPropertyOptional()
  @Column({ allowNull: true })
  address?: string;

  @Column({
    type: DataType.TEXT,
  })
  get engines(): string[] {
    return (this.getDataValue('engines') as unknown as string[])
      ? (JSON.parse(
          this.getDataValue('engines') as unknown as string,
        ) as unknown as string[])
      : [];
  }
  set engines(value: string[]) {
    this.setDataValue(
      'engines',
      JSON.stringify([...value]) as unknown as string[],
    );
  }

  @ApiPropertyOptional()
  @CreatedAt
  @Column
  created_at?: Date;

  @ApiPropertyOptional()
  @UpdatedAt
  @Column
  updated_at?: Date;
}
