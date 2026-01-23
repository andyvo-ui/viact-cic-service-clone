import {
  Table,
  Column,
  Model,
  DataType,
  CreatedAt,
  UpdatedAt,
  HasOne,
} from 'sequelize-typescript';
import { Company } from '../../company/models/company';

@Table({
  tableName: 'monitors',
})
export class Monitor extends Model<Monitor> {
  @Column({
    type: DataType.UUID,
    primaryKey: true,
    allowNull: false,
    defaultValue: DataType.UUIDV4,
  })
  declare id: string; // machineId

  @Column({
    type: DataType.STRING(255),
    allowNull: false,
  })
  declare company_code: string; // siteId, cicSiteId

  @HasOne(() => Company, {
    sourceKey: 'company_code',
    foreignKey: 'company_code',
    as: 'company',
  })
  declare company?: Company | null;

  @Column({
    type: DataType.STRING(255),
    allowNull: false,
  })
  declare name: string; // deviceName

  @Column({
    type: DataType.STRING(255),
    allowNull: false,
  })
  declare sn: string; // deviceSn

  @Column({
    type: DataType.STRING(255),
    allowNull: false,
  })
  declare connection_uri: string; // metadata.streamUrl

  @Column({
    type: DataType.STRING(255),
    allowNull: false,
  })
  declare location: string; // metadata.locationDesc

  @Column({
    type: DataType.TEXT,
  })
  get engines(): string[] {
    return (this.getDataValue('engines') as unknown as string[])
      ? (JSON.parse(
          this.getDataValue('engines') as unknown as string,
        ) as unknown as string[])
      : [];
  }
  set engines(value: string[]) {
    this.setDataValue(
      'engines',
      JSON.stringify([...value]) as unknown as string[],
    );
  }

  @Column({
    type: DataType.STRING(255),
    allowNull: false,
  })
  declare description: string; // metadata.remark

  @CreatedAt
  declare created_at: Date; // pushTime

  @UpdatedAt
  declare updated_at: Date; // updatedAt
}
