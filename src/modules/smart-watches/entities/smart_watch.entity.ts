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
  company_code: string;

  @Column({
    type: DataType.DATE,
  })
  timestamp?: Date | null;

  @Column({
    type: DataType.STRING,
  })
  name?: string;

  @Column({
    type: DataType.STRING,
  })
  description?: string;

  @CreatedAt
  @Column
  created_at: Date;

  @UpdatedAt
  @Column
  updated_at: Date;

  worker?: {
    id: string;
    name: string;
    phone: string;
  };

  remark?: string;
}
