import {
  Table,
  Column,
  Model,
  CreatedAt,
  UpdatedAt,
  DataType,
} from 'sequelize-typescript';

@Table({
  tableName: 'cic_mcp_clients',
})
export class CicMcpClient extends Model<CicMcpClient> {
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
