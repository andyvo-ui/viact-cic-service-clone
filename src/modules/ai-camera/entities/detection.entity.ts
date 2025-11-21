import {
  Table,
  Column,
  Model,
  CreatedAt,
  UpdatedAt,
  PrimaryKey,
  BelongsTo,
  ForeignKey,
} from 'sequelize-typescript';
import { Monitor } from './monitor.entity';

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

  @BelongsTo(() => Monitor, {
    foreignKey: 'monitor_id',
    targetKey: 'id',
    as: 'monitor',
  })
  declare monitor?: Monitor | null;

  @Column
  declare license_plate: string;

  @CreatedAt
  @Column
  declare created_at: Date;

  @UpdatedAt
  @Column
  declare updated_at: Date;
}
