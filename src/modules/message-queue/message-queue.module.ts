import { Global, Module, DynamicModule } from '@nestjs/common';
import { RabbitMQModule } from './rabbitmq/rabbitmq.module';

/**
 * Message Queue Module
 * Abstract module that encapsulates message queue implementations
 * (RabbitMQ, Kafka, etc.)
 *
 * This module wraps the actual implementation (currently RabbitMQ)
 * so that other modules don't need to know about the specific implementation.
 *
 * All implementations must provide:
 * - IMessageQueueConnectionService
 * - IMessageQueueService
 */
@Global()
@Module({})
export class MessageQueueModule {
  static forRoot(): DynamicModule {
    return {
      module: MessageQueueModule,
      imports: [RabbitMQModule.forRoot()],
      exports: [RabbitMQModule], // Re-export RabbitMQModule to expose its providers
    };
  }
}
