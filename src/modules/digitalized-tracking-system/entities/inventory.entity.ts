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
  HasMany,
  HasOne,
} from 'sequelize-typescript';
import InventoryHistory from './inventory-history.entity';
import InventoryReminder from './inventory-reminder.entity';
import { ObjectMapping } from '../../objects-mapping/models/object_mapping.model';
import { Company } from '../../company/models/company';

export enum INVENTORY_STATUS {
  CHECKING_REQUIRED = 'CHECKING_REQUIRED',
  CHECKING = 'CHECKING',
  CHECKED = 'CHECKED',
  EXPIRED = 'EXPIRED',
  LOST = 'LOST',
}

@Table({
  modelName: 'inventories',
})
export default class Inventory extends Model<Inventory> {
  @PrimaryKey
  @ForeignKey(() => ObjectMapping)
  @ForeignKey(() => InventoryHistory)
  @Column
  declare id: string; // → deviceSn, machineId

  @Column
  declare equipmentId: string; // → machineId

  @Column({
    type: DataType.ENUM(
      INVENTORY_STATUS.CHECKING_REQUIRED,
      INVENTORY_STATUS.CHECKING,
      INVENTORY_STATUS.CHECKED,
      INVENTORY_STATUS.EXPIRED,
      INVENTORY_STATUS.LOST,
    ),
    defaultValue: INVENTORY_STATUS.CHECKING_REQUIRED,
  })
  status: string; // → deviceStatus, checkStatus

  @Column
  declare company_code: string; // → siteId

  @Column
  category: string; // → machineType, type

  @Column
  examination!: string; // → certificateNumber, remark

  @Column({
    type: DataType.TEXT, // Store as JSON string in database
  })
  get document_ids(): string[] {
    if (!this.getDataValue('document_ids')) return [];
    if (typeof this.getDataValue('document_ids') === 'string') {
      return JSON.parse(
        this.getDataValue('document_ids') as unknown as string,
      ) as string[];
    }

    if (Array.isArray(this.getDataValue('document_ids'))) {
      return this.getDataValue('document_ids') as unknown as string[];
    }
    return [];
  }

  set document_ids(value: string[]) {
    this.setDataValue('document_ids', JSON.stringify(value) as any);
  }

  @Column({
    type: DataType.DATE,
    allowNull: true,
  })
  declare cert_from: Date | null; // → certificateStartDate

  @Column({
    type: DataType.DATE,
    allowNull: true,
  })
  declare cert_to: Date | null; // → certificateEndDate, certificateStatus (calculated)

  @Column
  last_maintenance_date!: Date; // → used for alert logic

  @Column({
    type: DataType.BOOLEAN,
    defaultValue: false,
  })
  enable_reminder: boolean; // → alert enablement

  @Column
  longitude?: number; // → fallback location

  @Column
  latitude?: number; // → fallback location

  @CreatedAt
  @Column
  created_at!: Date; // → createTime, entryDate

  @UpdatedAt
  @Column
  updated_at!: Date; // → pushAt

  @HasMany(() => InventoryReminder)
  public inventory_reminders: InventoryReminder[] | null;

  @HasMany(() => InventoryHistory)
  public inventory_histories: InventoryHistory[] | null;

  @BelongsTo(() => ObjectMapping, {
    foreignKey: 'id',
    targetKey: 'object_id',
  })
  object_mapping: ObjectMapping;

  @HasOne(() => Company, {
    sourceKey: 'company_code',
    foreignKey: 'company_code',
    as: 'company',
  })
  declare company?: Company | null;
}
