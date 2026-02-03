import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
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
  BelongsTo,
} from 'sequelize-typescript';
import { ScaffoldDeviceStatus } from '../enums/ScaffoldDeviceStatus';
import { ObjectMapping } from '../../objects-mapping/models/object_mapping.model';

export interface IScaffoldDevice {
  id: string;
  company_code: string;
  device_id: string;
  status: ScaffoldDeviceStatus;
  name?: string;
  location?: string;
  sensor_number?: number;
  battery_percentage?: number;
  temperature?: number;
  humidity?: number;
  air_pressure?: number;
  latest_inclination?: number;
  normal_inclination?: number;
  deviation?: number;
  last_data_timestamp?: Date;
  created_at?: Date;
  updated_at?: Date;
}

@Table({
  modelName: 'integration_scaffold_devices',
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
    {
      fields: ['status'],
    },
  ],
})
export default class ScaffoldDevice
  extends Model<ScaffoldDevice>
  implements IScaffoldDevice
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
  @IsString()
  declare name?: string;

  @Column({
    allowNull: true,
  })
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  declare location?: string;

  @Column({
    allowNull: true,
  })
  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber()
  declare sensor_number?: number;

  @Column
  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber()
  declare battery_percentage?: number;

  @Column
  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber()
  declare temperature?: number;

  @Column
  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber()
  declare humidity?: number;

  @Column
  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber()
  declare air_pressure?: number;

  @Column
  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber()
  declare latest_inclination?: number;

  @Column
  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber()
  declare normal_inclination?: number;

  @Column
  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber()
  declare deviation?: number;

  @Column
  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  declare last_data_timestamp?: Date;

  @CreatedAt
  @Column
  declare created_at?: Date;

  @UpdatedAt
  @Column
  declare updated_at?: Date;

  @ApiPropertyOptional({ type: ObjectMapping })
  @BelongsTo(() => ObjectMapping, {
    foreignKey: 'id',
    targetKey: 'object_id',
  })
  declare object_mapping?: ObjectMapping;
}
