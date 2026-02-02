import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsNotEmpty, IsOptional, IsString } from 'class-validator';
import {
  Table,
  Column,
  Model,
  CreatedAt,
  UpdatedAt,
  PrimaryKey,
  DataType,
} from 'sequelize-typescript';

export interface IMewpDevice {
  id: string;
  company_code: string;
  device_id: string;
  name?: string;
  remark?: string;
  created_at?: Date;
  updated_at?: Date;
}

@Table({
  modelName: 'mewp_devices',
  indexes: [
    {
      unique: true,
      fields: ['company_code', 'device_id'],
    },
    {
      fields: ['company_code'],
    },
    {
      fields: ['device_id'],
    },
  ],
})
export default class MewpDevice
  extends Model<MewpDevice>
  implements IMewpDevice
{
  @PrimaryKey
  @Column({
    allowNull: false,
    defaultValue: DataType.UUIDV4,
    type: DataType.UUID,
  })
  @ApiProperty()
  declare id: string;

  @Column({
    allowNull: false,
  })
  @ApiProperty()
  @IsNotEmpty()
  @IsString()
  declare company_code: string;

  @Column({
    allowNull: false,
  })
  @ApiProperty()
  @IsNotEmpty()
  @IsString()
  declare device_id: string;

  @Column
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  declare name?: string;

  @Column({
    type: DataType.TEXT,
    allowNull: true,
  })
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  declare remark?: string;

  @CreatedAt
  @Column
  declare created_at?: Date;

  @UpdatedAt
  @Column
  declare updated_at?: Date;
}
