import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  Table,
  Column,
  Model,
  DataType,
  CreatedAt,
  UpdatedAt,
  PrimaryKey,
  HasOne,
  ForeignKey,
  HasMany,
} from 'sequelize-typescript';

export enum ObjectType {
  FLOOR = 'floor',
  ZONE = 'zone',
  DEVICE = 'device',
  SMART_WATCH = 'smart_watch',
  SMART_LOCK = 'smart_lock',
  GAS_SENSOR = 'gas_sensor',
  IMAGE = 'image',
  TENDERD = 'tenderd',
  PERMIT = 'permit',
  CAMERA = 'camera',
  DIGITAL_TRACKING = 'digital_tracking',
  SHIP_TRACKING = 'ship_tracking',
  REFERENCE_POINT = 'reference_point',
  FLEET = 'fleet',
  SMART_HELMET = 'smart_helmet',
  TILT_SENSOR = 'tilt_sensor',
  VIBRATION_SENSOR = 'vibration_sensor',
  WATER_LEVEL = 'water_level',
  SMART_GATE = 'smart_gate',
  NOISE_SENSOR = 'noise_sensor',
  DUST_SENSOR = 'dust_sensor',
}

@Table({
  tableName: 'objects_mapping',
})
export class ObjectMapping extends Model {
  @ApiProperty()
  @PrimaryKey
  @Column({
    defaultValue: DataType.UUIDV4,
    type: DataType.UUID,
    allowNull: false,
  })
  declare id: string;

  @ApiProperty()
  @ForeignKey(() => ObjectMapping)
  @Column({
    type: DataType.STRING,
    allowNull: false,
  })
  object_id: string;

  @ApiProperty()
  @Column({
    type: DataType.STRING,
    allowNull: false,
  })
  object_type: ObjectType;

  @ApiPropertyOptional()
  @Column({
    type: DataType.STRING,
    allowNull: true,
  })
  parent_id?: string;

  @ApiPropertyOptional()
  @Column({
    type: DataType.STRING,
    allowNull: false,
  })
  company_code: string;

  @ApiPropertyOptional()
  @Column
  longitude: number;

  @ApiPropertyOptional()
  @Column
  latitude: number;

  @ApiPropertyOptional()
  @Column({
    defaultValue: 'floor',
    type: DataType.STRING,
  })
  parent_type: ObjectType;

  @ApiPropertyOptional()
  @CreatedAt
  created_at: Date;

  @ApiPropertyOptional()
  @UpdatedAt
  updated_at: Date;

  @HasOne(() => ObjectMapping)
  parent_object_mapping?: ObjectMapping;

  @HasMany(() => ObjectMapping)
  children_object_mappings?: ObjectMapping[];
}
