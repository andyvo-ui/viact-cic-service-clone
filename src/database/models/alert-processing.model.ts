import {
  Table,
  Column,
  Model,
  DataType,
  CreatedAt,
  UpdatedAt,
  PrimaryKey,
  Index,
} from 'sequelize-typescript';

@Table({
  tableName: 'alert_processing',
  indexes: [
    {
      name: 'idx_alert_processing_site_id_category4s_alert_id',
      unique: true,
      fields: ['siteId', 'category4S', 'alertId'],
    },
  ],
})
export class AlertProcessing extends Model<AlertProcessing> {
  @PrimaryKey
  @Column({
    type: DataType.UUID,
    defaultValue: DataType.UUIDV4,
    allowNull: false,
  })
  declare id: string;

  @Column({
    type: DataType.STRING,
    allowNull: false,
  })
  siteId: string;

  @Column({
    type: DataType.STRING,
    allowNull: false,
  })
  declare alertId: string;

  @Column({
    type: DataType.STRING,
    allowNull: false,
  })
  declare category4S: string;

  @Column({
    type: DataType.INTEGER,
    allowNull: false,
  })
  declare alertStatus: number;

  @CreatedAt
  @Column
  declare createdAt: Date;

  @UpdatedAt
  @Column
  declare updatedAt: Date;
}

