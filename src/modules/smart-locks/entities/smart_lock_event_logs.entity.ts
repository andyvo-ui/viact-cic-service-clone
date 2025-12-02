import {
  Table,
  Column,
  Model,
  PrimaryKey,
  DataType,
  BelongsTo,
  ForeignKey,
} from 'sequelize-typescript';
import { SmartLockDeviceInfo } from './smart_lock_device_info.entity';

export enum SmartLockEventTypes {
  UNLOCK = 'unlock',
  CLOSE_THE_LOCK = 'close_the_lock',
  OUT_OF_THE_AREA_SEAL = 'out_of_the_area_seal',
  INTO_THE_AREA_UNBLOCKED = 'into_the_area_unblocked',
  UNPACK_DOOR = 'unpack_door',
  CLOSE_BOX_DOOR = 'close_box_door',
}

export enum SmartLockUnlockTypes {
  CARD_UNLOCK = 'card_unlock',
  REMOTE_UNLOCK = 'remote_unlock',
  BLUETOOTH_UNLOCK = 'bluetooth_unlock',
  ROPE_CUTTING_UNLOCK = 'repo_cutting_unlock',
  SMS_UNLOCK = 'sms_unlock',
  AREA_TRIGGER = 'area_trigger',
}

@Table({
  tableName: 'smart_lock_event_logs',
  timestamps: false,
})
export class SmartLockEventLogs extends Model {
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
  company_code: string;

  @Column({
    type: DataType.ENUM(...Object.values(SmartLockEventTypes)),
  })
  event_type: SmartLockEventTypes;

  @Column({
    type: DataType.ENUM(...Object.values(SmartLockUnlockTypes)),
  })
  unlock_type: SmartLockUnlockTypes;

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
  card: string;

  @Column({
    type: DataType.STRING,
  })
  password: string;

  @BelongsTo(() => SmartLockDeviceInfo)
  smartLockDeviceInfo?: SmartLockDeviceInfo;
}
