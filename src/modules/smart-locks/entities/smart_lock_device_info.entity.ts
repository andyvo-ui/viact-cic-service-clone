import {
  Table,
  Column,
  Model,
  CreatedAt,
  PrimaryKey,
  DataType,
  UpdatedAt,
} from 'sequelize-typescript';
import { SmartLockType } from '../constants/hardware-platforms.const';

@Table({
  tableName: 'smart_lock_device_info',
})
export class SmartLockDeviceInfo extends Model {
  // asset_id
  @PrimaryKey
  @Column({
    allowNull: false,
    type: DataType.STRING,
  })
  declare id: string;

  @Column({
    type: DataType.STRING,
  })
  name: string;

  @Column({
    type: DataType.STRING,
  })
  description: string;

  @Column({
    type: DataType.ENUM(...Object.values(SmartLockType)),
  })
  type: string;

  @Column({
    type: DataType.STRING,
  })
  company_code: string;

  @Column({
    type: DataType.DOUBLE,
  })
  longitude: number;

  @Column({
    type: DataType.DOUBLE,
  })
  latitude: number;

  @Column({
    type: DataType.TINYINT,
  })
  loc_type: number;

  @Column({
    type: DataType.BOOLEAN,
    defaultValue: false,
  })
  lock_status: boolean;

  @CreatedAt
  @Column
  created_at?: Date;

  @UpdatedAt
  @Column
  updated_at?: Date;
}
