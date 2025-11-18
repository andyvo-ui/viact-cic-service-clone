import { Module, DynamicModule } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { RabbitMQConnectionService } from './rabbitmq-connection.service';
import { RabbitMQService } from './rabbitmq.service';
import rabbitmqConfig from '../../../config/rabbitmq.config';

/**
 * RabbitMQ Module
 * Provides RabbitMQ implementation for Message Queue
 */
@Module({})
export class RabbitMQModule {
  static forRoot(): DynamicModule {
    return {
      module: RabbitMQModule,
      imports: [
        ConfigModule.forRoot({
          load: [rabbitmqConfig],
        }),
      ],
      providers: [
        {
          provide: 'IMessageQueueConnectionService',
          useClass: RabbitMQConnectionService,
        },
        {
          provide: 'IMessageQueueService',
          useClass: RabbitMQService,
        },
      ],
      exports: ['IMessageQueueConnectionService', 'IMessageQueueService'],
    };
  }
}
