import {
  Column,
  CreatedAt,
  DataType,
  ForeignKey,
  Model,
  PrimaryKey,
  Table,
  UpdatedAt,
} from 'sequelize-typescript';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsNotEmpty, IsOptional, IsString } from 'class-validator';
import { Company } from './company';

/**
 * Interface for a single company setting
 */
export interface ICompanySetting {
  key: string;
  value?: unknown;
}

@Table({
  modelName: 'company_settings',
  indexes: [
    {
      unique: true,
      fields: ['company_id', 'key'],
    },
  ],
})
export default class CompanySetting extends Model implements ICompanySetting {
  @ApiProperty()
  @PrimaryKey
  @Column({
    type: DataType.UUID,
    defaultValue: DataType.UUIDV4,
  })
  declare id: string;

  @ApiProperty()
  @ForeignKey(() => Company)
  @Column
  @IsNotEmpty()
  @IsString()
  declare company_id: string;

  @ApiProperty({
    description: 'Setting key',
  })
  @Column
  @IsNotEmpty()
  @IsString()
  declare key: string;

  @ApiPropertyOptional({
    description: 'Setting value in JSON string format',
  })
  @Column({
    type: DataType.TEXT,
  })
  @IsOptional()
  @IsString()
  declare value?: string;

  @ApiPropertyOptional()
  @CreatedAt
  @Column
  declare created_at?: Date;

  @ApiPropertyOptional()
  @UpdatedAt
  @Column
  declare updated_at?: Date;
}
