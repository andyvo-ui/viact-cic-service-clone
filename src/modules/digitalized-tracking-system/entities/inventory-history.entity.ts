import {
  Table,
  Column,
  Model,
  CreatedAt,
  PrimaryKey,
  UpdatedAt,
  ForeignKey,
  BelongsTo,
  DataType,
} from 'sequelize-typescript';
import Inventory from './inventory.entity';

@Table({
  modelName: 'inventory_histories',
})
export default class InventoryHistory extends Model<InventoryHistory> {
  @PrimaryKey
  @Column
  declare id: string;

  @Column
  @ForeignKey(() => Inventory)
  inventoryId: string;

  @Column({
    type: DataType.TEXT,
  })
  get diff(): { prev: any; cur: any; changedFields: string[] } {
    const value = this.getDataValue('diff');
    if (!value) {
      return { prev: {}, cur: {}, changedFields: [] };
    }
    if (typeof value === 'string') {
      return JSON.parse(value) as {
        prev: any;
        cur: any;
        changedFields: string[];
      };
    }
    return value as { prev: any; cur: any; changedFields: string[] };
  }

  set diff(value: { prev: any; cur: any; changedFields: string[] }) {
    this.setDataValue('diff', JSON.stringify(value) as any);
  }

  @Column
  type: string; // → 'create', 'update', etc.

  @Column
  created_by: string; // → creator, inspectorName (potential)

  @CreatedAt
  @Column
  created_at!: Date;

  @UpdatedAt
  @Column
  updated_at!: Date;

  @BelongsTo(() => Inventory)
  inventory: Inventory;
}
