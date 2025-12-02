import {
  Table,
  Column,
  Model,
  CreatedAt,
  UpdatedAt,
  PrimaryKey,
  DataType,
} from 'sequelize-typescript';

@Table({
  tableName: 'smart_lock_card_mapping',
})
export class SmartLockCardMapping extends Model {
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
  company_code: string;

  @Column({
    type: DataType.STRING,
  })
  card_id: string;

  @Column({
    type: DataType.STRING,
  })
  card_name: string;

  @CreatedAt
  @Column
  created_at?: Date;

  @UpdatedAt
  @Column
  updated_at?: Date;
}
