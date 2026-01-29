import {
  Table,
  Column,
  Model,
  CreatedAt,
  PrimaryKey,
  UpdatedAt,
  ForeignKey,
  DataType,
  BelongsTo,
} from 'sequelize-typescript';
import Inventory from './inventory.entity';

export enum InventoryReminderType {
  HOUR = 'hour',
  DAY = 'day',
  WEEK = 'week',
  MONTH = 'month',
}

@Table({
  modelName: 'inventory_reminders',
})
export default class InventoryReminder extends Model<InventoryReminder> {
  @PrimaryKey
  @Column({
    allowNull: false,
    defaultValue: DataType.UUIDV4,
    type: DataType.UUID,
  })
  declare id: string; // → alertId

  @Column
  @ForeignKey(() => Inventory)
  inventoryId: string; // → reference to device

  @Column
  time: number; // → reminder time value

  @Column({
    type: DataType.ENUM(
      InventoryReminderType.HOUR,
      InventoryReminderType.DAY,
      InventoryReminderType.WEEK,
      InventoryReminderType.MONTH,
    ),
    defaultValue: InventoryReminderType.HOUR,
  })
  type: string; // → reminder time unit

  @Column
  is_sent: boolean; // → alertStatus (sent = processed)

  @CreatedAt
  @Column
  created_at!: Date; // → alertTime

  @UpdatedAt
  @Column
  updated_at!: Date;

  @BelongsTo(() => Inventory)
  inventory: Inventory;
}
