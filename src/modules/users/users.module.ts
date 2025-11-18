import { Module } from '@nestjs/common';
import { SequelizeModule } from '@nestjs/sequelize';
import { UsersService } from './users.service';
import { UsersController } from './users.controller';
import { User } from './entities/user.entity';
import { TransformerService } from '../../common/services/transformer.service';
import { PaginationService } from '../../common/services/pagination.service';
import { MessageQueueModule } from '../message-queue/message-queue.module';

@Module({
  imports: [SequelizeModule.forFeature([User]), MessageQueueModule.forRoot()],
  controllers: [UsersController],
  providers: [UsersService, TransformerService, PaginationService],
  exports: [UsersService],
})
export class UsersModule {}
