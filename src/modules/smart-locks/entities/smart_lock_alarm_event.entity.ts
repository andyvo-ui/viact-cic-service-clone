import {
  Table,
  Column,
  Model,
  PrimaryKey,
  DataType,
  ForeignKey,
  BelongsTo,
} from 'sequelize-typescript';
import { SmartLockDeviceInfo } from './smart_lock_device_info.entity';

export const SmartLockAlarmTypes = {
  40: 'ROPE_CUT',
  41: 'VIBRATION',
  42: 'UNLOCK_FOR_TOO_LONG',
  43: 'WRONG_PASS_MANY_TIME',
  44: 'INVALID_CARD',
  45: 'LOW_BATTERY',
  46: 'BACK_COVER_OPEN',
  47: 'CARD_LOCK',
  400: 'VIBRATION_ALARM',
  401: 'LOCK_PICKING_ALARM',
};

@Table({
  tableName: 'smart_lock_alarm_events',
  timestamps: false,
})
export class SmartLockAlarmEvent extends Model {
  @PrimaryKey
  @Column({
    allowNull: false,
    defaultValue: DataType.UUIDV4,
    type: DataType.UUID,
  })
  declare id: string;

  @ForeignKey(() => SmartLockDeviceInfo)
  @Column({
    type: DataType.STRING,
    allowNull: false,
  })
  asset_id: string;

  @Column({
    type: DataType.STRING,
  })
  gateway_id?: string;

  @Column({
    type: DataType.STRING,
  })
  company_code?: string;

  @Column({
    type: DataType.NUMBER,
  })
  alarm_type: number;

  @Column({
    type: DataType.DATE,
  })
  datetime: Date;

  @Column({
    type: DataType.DOUBLE,
  })
  longitude: number;

  @Column({
    type: DataType.DOUBLE,
  })
  latitude: number;

  @Column({
    type: DataType.INTEGER,
  })
  speed: number;

  @Column({
    type: DataType.FLOAT,
  })
  mileage: number;

  @Column({
    type: DataType.STRING,
  })
  cells: string;

  @Column({
    type: DataType.STRING,
  })
  describe: string;

  @Column({
    type: DataType.STRING,
  })
  file_index: string;

  @BelongsTo(() => SmartLockDeviceInfo)
  smartLockDeviceInfo?: SmartLockDeviceInfo;
}
