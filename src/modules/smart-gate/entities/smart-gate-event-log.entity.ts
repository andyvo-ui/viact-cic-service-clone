import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsDateString,
  IsEnum,
  IsNotEmpty,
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
import { SmartGateDevice } from './smart-gate-device.entity';
import { InOutType } from '../enums/InOutType';

export interface ISmartGateEventLog {
  id: string;
  company_code: string;
  imei: string;
  device_id: string;
  device?: SmartGateDevice;
  card_no: string;
  employee_id: string;
  inout_type: InOutType;
  department: string;
  event_time: Date;
  worker_name?: string;
  raw_payload?: any;
  created_at?: Date;
  updated_at?: Date;
}

@Table({
  modelName: 'smart_gate_event_logs',
})
export class SmartGateEventLog extends Model implements ISmartGateEventLog {
  @ApiProperty()
  @PrimaryKey
  @Column({ type: DataType.UUID, defaultValue: DataType.UUIDV4 })
  declare id: string;

  @ApiProperty()
  @IsNotEmpty()
  @IsString()
  @Column({ type: DataType.STRING, allowNull: false })
  company_code: string;

  @ApiProperty({
    description: 'Smart gate device IMEI',
  })
  @IsNotEmpty()
  @IsString()
  @Column({ type: DataType.STRING, allowNull: false })
  imei: string;

  @ApiProperty({
    description: 'Smart gate device ID',
  })
  @IsNotEmpty()
  @IsString()
  @ForeignKey(() => SmartGateDevice)
  @Column({ type: DataType.UUID, allowNull: false })
  device_id: string;

  @BelongsTo(() => SmartGateDevice)
  device?: SmartGateDevice;

  @ApiProperty({
    description: 'Worker card number',
  })
  @IsString()
  @IsNotEmpty()
  @Column({ type: DataType.STRING, allowNull: false })
  card_no: string;

  @ApiProperty({
    description: 'Worker ID',
  })
  @IsString()
  @IsNotEmpty()
  @Column({ type: DataType.STRING, allowNull: false })
  employee_id: string;

  @ApiProperty({
    description: 'In/Out type',
    enum: Object.values(InOutType),
  })
  @IsNotEmpty()
  @IsEnum(InOutType)
  @Column({ type: DataType.STRING, allowNull: false })
  inout_type: InOutType;

  @ApiProperty({
    description: 'Worker department',
  })
  @IsNotEmpty()
  @IsString()
  @Column({ type: DataType.STRING, allowNull: false })
  department: string;

  @ApiProperty({ type: String, description: 'ISO timestamp' })
  @Column({ type: DataType.DATE })
  @IsNotEmpty()
  @IsDateString()
  event_time: Date;

  @ApiPropertyOptional({ description: 'Worker name (English or Chinese)' })
  @IsOptional()
  @IsString()
  @Column({ type: DataType.STRING })
  worker_name?: string;

  @ApiPropertyOptional({ description: 'Raw payload received from the device' })
  @Column({ type: DataType.JSON })
  @IsOptional()
  raw_payload?: any;

  @ApiPropertyOptional({ description: 'Created at' })
  @CreatedAt
  @Column
  created_at?: Date;

  @ApiPropertyOptional({ description: 'Updated at' })
  @UpdatedAt
  @Column
  updated_at?: Date;
}
