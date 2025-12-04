import {
  Table,
  Column,
  Model,
  PrimaryKey,
  CreatedAt,
  UpdatedAt,
  ForeignKey,
  BelongsTo,
} from 'sequelize-typescript';
import { ObjectMapping } from '../../../database/models/object-mapping.model';

@Table({
  tableName: 'gas_meter_devices',
  timestamps: false,
})
export class GasSensor extends Model<GasSensor> {
  @ForeignKey(() => ObjectMapping)
  @PrimaryKey
  @Column
  device_id: string;

  @Column
  company_code: string;

  @Column
  alias: string;

  @Column
  name: string;

  @CreatedAt
  @Column
  created_at!: Date;

  @UpdatedAt
  @Column
  updated_at!: Date;

  @BelongsTo(() => ObjectMapping, {
    foreignKey: 'device_id',
    targetKey: 'object_id',
  })
  object_mapping: ObjectMapping;
}
