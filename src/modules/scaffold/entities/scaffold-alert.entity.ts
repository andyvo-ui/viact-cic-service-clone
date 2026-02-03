import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsDate,
  IsDateString,
  IsEnum,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
} from 'class-validator';
import {
  Table,
  Column,
  Model,
  CreatedAt,
  UpdatedAt,
  PrimaryKey,
  DataType,
  ForeignKey,
  BelongsTo,
} from 'sequelize-typescript';
import ScaffoldDevice from './scaffold-device.entity';
import { ScaffoldDeviceStatus } from '../enums/ScaffoldDeviceStatus';

export interface IScaffoldAlert {
  id: string;
  company_code: string;
  device_id: string;
  scaffold_device_id: string;
  status: ScaffoldDeviceStatus;
  angle_deviation?: number;
  normal_angle?: number;
  angle?: number;
  battery_percentage?: number;
  pressure?: number;
  humidity?: number;
  temperature?: number;
  timestamp: Date;
}

@Table({
  modelName: 'integration_scaffold_alerts',
  indexes: [
    {
      fields: ['scaffold_device_id'],
    },
    {
      fields: ['company_code'],
    },
    {
      fields: ['device_id'],
    },
    {
      fields: ['timestamp'],
    },
    {
      fields: ['status'],
    },
  ],
})
export default class ScaffoldAlert
  extends Model<ScaffoldAlert>
  implements IScaffoldAlert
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

  @ForeignKey(() => ScaffoldDevice)
  @Column({
    allowNull: false,
  })
  @ApiProperty()
  @IsNotEmpty()
  @IsString()
  declare scaffold_device_id: string;

  @BelongsTo(() => ScaffoldDevice, { constraints: false })
  declare scaffold_device?: ScaffoldDevice | null;

  @Column({
    allowNull: false,
  })
  @ApiProperty()
  @IsNotEmpty()
  @IsString()
  declare device_id: string;

  @Column({
    allowNull: false,
    type: DataType.ENUM(...Object.values(ScaffoldDeviceStatus)),
  })
  @ApiProperty()
  @IsNotEmpty()
  @IsEnum(ScaffoldDeviceStatus)
  declare status: ScaffoldDeviceStatus;

  @Column
  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber()
  declare angle_deviation?: number;

  @Column
  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber()
  declare normal_angle?: number;

  @Column
  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber()
  declare angle?: number;

  @Column
  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber()
  declare battery_percentage?: number;

  @Column
  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber()
  declare pressure?: number;

  @Column
  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber()
  declare humidity?: number;

  @Column
  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber()
  declare temperature?: number;

  @Column
  @ApiProperty()
  @IsNotEmpty()
  @IsDate()
  declare timestamp: Date;

  @CreatedAt
  @Column
  declare created_at?: Date;

  @UpdatedAt
  @Column
  declare updated_at?: Date;
}
