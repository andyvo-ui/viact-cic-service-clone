import {
  Table,
  Column,
  Model,
  CreatedAt,
  UpdatedAt,
  PrimaryKey,
  BelongsTo,
  ForeignKey,
  HasOne,
} from 'sequelize-typescript';
import { Monitor } from './monitor.entity';
import { Company } from '../../company/models/company';

@Table({
  modelName: 'detections',
})
export default class Detection extends Model<Detection> {
  @PrimaryKey
  @Column
  declare id: string; // alertId

  @Column
  declare timestamp: Date; // alertTime

  @Column
  declare approved: string;

  @ForeignKey(() => Monitor)
  @Column
  declare monitor_id: string; // ~ deviceSn

  @Column
  declare engine: string; // alertType

  @Column
  declare image_url: string; // metadata.imageUrl

  @Column
  declare video_url: string;

  // @ForeignKey(() => Company)
  // @Column
  // declare company_code?: string;

  @BelongsTo(() => Monitor, {
    foreignKey: 'monitor_id',
    targetKey: 'id',
    as: 'monitor',
  })
  declare monitor?: Monitor | null;

  // @HasOne(() => Company, {
  //   sourceKey: 'company_code',
  //   foreignKey: 'company_code',
  //   as: 'company',
  // })
  // declare company?: Company | null;

  @Column
  declare license_plate: string;

  @CreatedAt
  @Column
  declare created_at: Date;

  @UpdatedAt
  @Column
  declare updated_at: Date;
}
