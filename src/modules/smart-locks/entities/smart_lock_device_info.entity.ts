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
  declare name: string;

  @Column({
    type: DataType.STRING,
  })
  declare description: string;

  @Column({
    type: DataType.ENUM(...Object.values(SmartLockType)),
  })
  declare type: string;

  @Column({
    type: DataType.STRING,
  })
  declare company_code: string;

  @Column({
    type: DataType.DOUBLE,
  })
  declare longitude: number;

  @Column({
    type: DataType.DOUBLE,
  })
  declare latitude: number;

  @Column({
    type: DataType.TINYINT,
  })
  declare loc_type: number;

  @Column({
    type: DataType.BOOLEAN,
    defaultValue: false,
  })
  declare lock_status: boolean;

  @CreatedAt
  @Column
  declare created_at: Date;

  @UpdatedAt
  @Column
  declare updated_at: Date;
}
