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
import InventoryReminder, {
  InventoryReminderType,
} from './inventory-reminder.entity';

export enum InventoryAlertType {
  REMINDER = 'reminder',
  EXPIRED = 'expired',
}

@Table({
  modelName: 'inventory_alerts',
})
export default class InventoryAlert extends Model<InventoryAlert> {
  @PrimaryKey
  @Column({
    allowNull: false,
    defaultValue: DataType.UUIDV4,
    type: DataType.UUID,
  })
  declare id: string;

  @Column
  @ForeignKey(() => Inventory)
  declare inventoryId: string;

  @Column({
    type: DataType.ENUM(
      InventoryAlertType.REMINDER,
      InventoryAlertType.EXPIRED,
    ),
    allowNull: false,
  })
  declare alert_type: string;

  @Column
  declare title: string;

  @Column({
    type: DataType.TEXT,
  })
  declare message: string;

  @Column
  declare company_code: string;

  @Column
  declare equipmentId: string;

  @Column
  declare category: string;

  @Column
  declare status: string;

  @Column({
    type: DataType.INTEGER,
    allowNull: true,
  })
  declare reminder_time: number | null;

  @Column({
    type: DataType.ENUM(
      InventoryReminderType.HOUR,
      InventoryReminderType.DAY,
      InventoryReminderType.WEEK,
      InventoryReminderType.MONTH,
    ),
    allowNull: true,
  })
  declare reminder_type: string | null;

  @Column
  declare cert_from: Date;

  @Column
  declare cert_to: Date;

  @CreatedAt
  @Column
  declare created_at: Date;

  @UpdatedAt
  @Column
  declare updated_at: Date;

  @BelongsTo(() => Inventory)
  declare inventory: Inventory;
}
