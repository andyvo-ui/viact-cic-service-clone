import {
  Table,
  Column,
  Model,
  PrimaryKey,
  CreatedAt,
  UpdatedAt,
  DataType,
} from 'sequelize-typescript';

@Table({
  tableName: 'smart_watches',
})
export class SmartWatch extends Model<SmartWatch> {
  @PrimaryKey
  @Column({
    allowNull: false,
    defaultValue: DataType.UUIDV4,
    type: DataType.UUID,
  })
  declare id: string;

  @Column({
    type: DataType.STRING,
  })
  declare company_code: string;

  @Column({
    type: DataType.DATE,
  })
  declare timestamp?: Date | null;

  @Column({
    type: DataType.STRING,
  })
  declare name?: string;

  @Column({
    type: DataType.STRING,
  })
  declare description?: string;

  @CreatedAt
  @Column
  declare created_at: Date;

  @UpdatedAt
  @Column
  declare updated_at: Date;

  declare worker?: {
    id: string;
    name: string;
    phone: string;
  };
}
