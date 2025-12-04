import {
  Table,
  Column,
  Model,
  DataType,
  CreatedAt,
  UpdatedAt,
  PrimaryKey,
  HasOne,
} from 'sequelize-typescript';

export enum ObjectType {
  ZONE = 'zone',
  DEVICE = 'device',
  SMART_WATCH = 'smart_watch',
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
  NOISE_SENSOR = 'noise_sensor',
  SMART_GATE = 'smart_gate',
  SMART_LOCK = 'smart_lock',
  FLOOR = 'floor',
}

@Table({
  tableName: 'objects_mapping',
})
export class ObjectMapping extends Model<ObjectMapping> {
  @PrimaryKey
  @Column({
    defaultValue: DataType.UUIDV4,
    type: DataType.UUID,
    allowNull: false,
  })
  declare id: string;

  @Column({
    type: DataType.STRING,
    allowNull: false,
  })
  object_id: string;

  @Column({
    type: DataType.STRING,
    allowNull: false,
  })
  object_type: string;

  @Column({
    type: DataType.STRING,
    allowNull: true,
  })
  parent_id?: string;

  @Column({
    type: DataType.STRING,
    allowNull: true,
  })
  parent_type?: string;

  @Column({
    type: DataType.STRING,
    allowNull: false,
  })
  company_code: string;

  @Column({
    type: DataType.DOUBLE,
    allowNull: true,
  })
  longitude?: number;

  @Column({
    type: DataType.DOUBLE,
    allowNull: true,
  })
  latitude?: number;

  @CreatedAt
  created_at: Date;

  @UpdatedAt
  updated_at: Date;
}
