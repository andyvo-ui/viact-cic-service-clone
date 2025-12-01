import {
  Table,
  Column,
  Model,
  CreatedAt,
  UpdatedAt,
  PrimaryKey,
  ForeignKey,
  BelongsTo,
  DataType,
} from 'sequelize-typescript';
import { Permit } from './permit.entity';
import { PermitUserTypes } from '../interface';

@Table({
  tableName: 'permit_users',
  timestamps: true,
})
export class PermitUser extends Model<PermitUser> {
  @PrimaryKey
  @Column
  declare id: string;

  @Column
  declare user_id: string;

  @Column
  declare user_email: string;

  @Column
  declare user_name: string;

  @ForeignKey(() => Permit)
  @Column
  declare permit_id: number;

  @BelongsTo(() => Permit, {
    foreignKey: 'permit_id',
    targetKey: 'id',
  })
  declare permit: Permit | null;

  @Column({
    type: DataType.ENUM(...Object.values(PermitUserTypes)),
  })
  declare type: PermitUserTypes;

  @Column({
    type: DataType.JSON,
  })
  declare assigned_sections: string[];

  @Column({
    type: DataType.BOOLEAN,
  })
  declare is_accepted: boolean | null;

  @Column({
    type: DataType.DATE,
  })
  declare set_accepted_at: Date;

  @Column({
    type: DataType.STRING,
  })
  declare reason: string;

  @Column
  declare order: number;

  @CreatedAt
  @Column
  declare created_at: Date;

  @UpdatedAt
  @Column
  declare updated_at: Date;
}
