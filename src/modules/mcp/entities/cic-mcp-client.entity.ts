import {
  Table,
  Column,
  Model,
  CreatedAt,
  UpdatedAt,
  DataType,
  PrimaryKey,
} from 'sequelize-typescript';

@Table({
  tableName: 'cic_mcp_clients',
  indexes: [
    {
      fields: ['site_id', 'client_id'],
      unique: true,
    },
    {
      fields: ['client_id'],
    },
    {
      fields: ['site_id'],
    },
  ],
})
export class CicMcpClient extends Model<CicMcpClient> {
  @PrimaryKey
  @Column({
    type: DataType.UUID,
    allowNull: false,
    defaultValue: DataType.UUIDV4,
  })
  declare id: string;

  @Column({
    type: DataType.STRING,
    allowNull: false,
  })
  declare site_id: string;

  @Column({
    type: DataType.STRING,
    allowNull: true,
  })
  declare cic_site_id?: string;

  @Column({
    type: DataType.STRING,
    allowNull: false,
  })
  declare client_id: string;

  @Column({
    type: DataType.STRING,
    allowNull: false,
  })
  declare client_secret: string;

  @Column({
    type: DataType.STRING,
    allowNull: true,
  })
  declare domain?: string;

  @CreatedAt
  declare created_at: Date;

  @UpdatedAt
  declare updated_at: Date;
}
