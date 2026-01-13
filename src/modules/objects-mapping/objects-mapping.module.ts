import { Module } from '@nestjs/common';
import { ObjectMapping } from './models/object_mapping.model';
import { SequelizeModule } from '@nestjs/sequelize';

@Module({
  imports: [SequelizeModule.forFeature([ObjectMapping])],
  controllers: [],
  providers: [],
})
export class ObjectsMappingModule {}
