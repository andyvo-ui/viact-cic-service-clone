import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsNotEmpty, IsOptional, IsString } from 'class-validator';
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
import { DeviceStatus } from '../enums/DeviceStatus';
import { ObjectMapping } from '../../../objects-mapping/models/object_mapping.model';

export interface ISmartGateDevice {
  id: string;
  company_code: string;
  imei: string;
  name?: string;
  status?: DeviceStatus;
  description?: string;
  created_at?: Date;
  updated_at?: Date;
  object_mapping?: ObjectMapping;
}

@Table({
  modelName: 'smart_gate_devices',
})
export class SmartGateDevice extends Model implements ISmartGateDevice {
  @ApiProperty()
  @PrimaryKey
  @Column({
    type: DataType.UUID,
    defaultValue: DataType.UUIDV4,
  })
  declare id: string;

  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  @Column({ allowNull: false, type: DataType.STRING })
  company_code: string;

  @ApiProperty({ description: 'Device IMEI' })
  @IsString()
  @IsNotEmpty()
  @Column({ allowNull: false, type: DataType.STRING })
  imei: string;

  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  @Column({ type: DataType.STRING })
  name?: string;

  @ApiPropertyOptional({ example: 'Connected', enum: DeviceStatus })
  @IsOptional()
  @IsEnum(DeviceStatus)
  @Column({ type: DataType.STRING })
  status?: DeviceStatus;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @Column({ type: DataType.TEXT })
  description?: string;

  @ApiPropertyOptional()
  @CreatedAt
  @Column
  created_at?: Date;

  @ApiPropertyOptional()
  @UpdatedAt
  @Column
  updated_at?: Date;

  @ApiPropertyOptional({ type: ObjectMapping })
  @BelongsTo(() => ObjectMapping, {
    foreignKey: 'id',
    targetKey: 'object_id',
  })
  object_mapping?: ObjectMapping;
}
