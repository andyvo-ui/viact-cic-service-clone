import { Module, DynamicModule } from '@nestjs/common';
import { RabbitMQConnectionService } from './rabbitmq-connection.service';
import { RabbitMQService } from './rabbitmq.service';

/**
 * RabbitMQ Module
 * Provides RabbitMQ implementation for Message Queue
 */
@Module({})
export class RabbitMQModule {
  static forRoot(): DynamicModule {
    return {
      module: RabbitMQModule,
      imports: [],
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
