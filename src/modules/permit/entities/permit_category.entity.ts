import {
  Table,
  Column,
  Model,
  PrimaryKey,
  HasMany,
  ForeignKey,
  HasOne,
} from 'sequelize-typescript';
import { PermitTemplate } from './permit_template.entity';
import { Permit } from './permit.entity';

@Table({
  tableName: 'permit_categories',
  timestamps: false,
})
export class PermitCategory extends Model<PermitCategory> {
  @ForeignKey(() => PermitTemplate)
  @ForeignKey(() => Permit)
  @PrimaryKey
  @Column
  declare id: string;

  @Column
  declare name: string;

  // used for sort
  @Column
  declare order: number;
}
