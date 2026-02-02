import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsNotEmpty, IsOptional, IsString, IsEnum } from 'class-validator';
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
import MewpDevice from './mewp-device.entity';
import { MewpAlertType } from '../enums/mewp-alert-type.enum';
import { MewpAlertLevel } from '../enums/mewp-alert-level.enum';
import { MewpAlertStatus } from '../enums/mewp-alert-status.enum';

export interface IMewpAlert {
  id: string;
  company_code: string;
  device_id: string;
  mewp_id: string;
  type: MewpAlertType;
  level: MewpAlertLevel;
  status: MewpAlertStatus;
  message?: string;
  timestamp: Date;
  notify_recipient_name?: string;
  notify_recipient_phone?: string;
  created_at?: Date;
  updated_at?: Date;
}

@Table({
  modelName: 'mewp_alerts',
  indexes: [
    {
      fields: ['mewp_id'],
    },
    {
      fields: ['company_code'],
    },
    {
      fields: ['device_id'],
    },
    {
      fields: ['type'],
    },
    {
      fields: ['timestamp'],
    },
    {
      fields: ['status'],
    },
  ],
})
export default class MewpAlert extends Model<MewpAlert> implements IMewpAlert {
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

  @ForeignKey(() => MewpDevice)
  @Column({
    allowNull: false,
  })
  @ApiProperty()
  @IsNotEmpty()
  @IsString()
  declare mewp_id: string;

  @BelongsTo(() => MewpDevice, { constraints: false })
  declare mewp_device?: MewpDevice | null;

  @Column({
    type: DataType.ENUM(
      MewpAlertType.LOW_BATTERY,
      MewpAlertType.OBSTACLES,
      MewpAlertType.STOP_AT_TOP,
      MewpAlertType.OTHERS,
    ),
    allowNull: false,
  })
  @ApiProperty()
  @IsNotEmpty()
  @IsEnum(MewpAlertType)
  declare type: MewpAlertType;

  @Column({
    type: DataType.INTEGER,
    allowNull: false,
    defaultValue: MewpAlertLevel.NOTIFICATION,
  })
  @ApiProperty()
  @IsNotEmpty()
  @IsEnum(MewpAlertLevel)
  declare level: MewpAlertLevel;

  @Column({
    type: DataType.INTEGER,
    allowNull: false,
    defaultValue: MewpAlertStatus.UNPROCESSED,
  })
  @ApiProperty()
  @IsNotEmpty()
  @IsEnum(MewpAlertStatus)
  declare status: MewpAlertStatus;

  @Column({
    type: DataType.TEXT,
    allowNull: true,
  })
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  declare message?: string;

  @Column({
    allowNull: false,
  })
  @ApiProperty()
  @IsNotEmpty()
  declare timestamp: Date;

  @Column({
    allowNull: true,
  })
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  declare notify_recipient_name?: string;

  @Column({
    allowNull: true,
  })
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  declare notify_recipient_phone?: string;

  @CreatedAt
  @Column
  declare created_at?: Date;

  @UpdatedAt
  @Column
  declare updated_at?: Date;
}
