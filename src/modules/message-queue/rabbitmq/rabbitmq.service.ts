import { Injectable, Logger, Inject, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Subscription } from 'rxjs';
import * as amqp from 'amqplib';
import {
  IMessageQueueService,
  type PublishOptions,
  SubscribeOptions,
  MessageHandler,
} from '../../../common/interfaces/message-queue.interface';
import { RabbitMQConnectionService } from './rabbitmq-connection.service';

@Injectable()
export class RabbitMQService implements IMessageQueueService, OnModuleDestroy {
  private readonly logger = new Logger(RabbitMQService.name);
  private readonly subscribers = new Map<
    string,
    {
      options: SubscribeOptions;
      handler: MessageHandler;
      consumerTag?: string;
    }
  >();

  private readonly queuePrefix: string;
  private connectionStatusSubscription?: Subscription;

  constructor(
    @Inject('IMessageQueueConnectionService')
    private readonly connectionService: RabbitMQConnectionService,
    private readonly configService: ConfigService,
  ) {
    this.queuePrefix =
      this.configService.get<string>('rabbitmq.queue.prefix') || '';

    // Setup single connection status listener to handle re-subscription for all queues
    this.setupReconnectionListener();
  }

  /**
   * Setup a single listener for connection status changes
   * This prevents memory leaks from multiple subscriptions
   */
  private setupReconnectionListener(): void {
    this.connectionStatusSubscription =
      this.connectionService.connectionStatus$.subscribe((status) => {
        if (status.connected && this.subscribers.size > 0) {
          this.logger.log(
            `Reconnection detected, re-subscribing to ${this.subscribers.size} queue(s)`,
          );
          void this.resubscribeAllQueues();
        }
      });
  }

  /**
   * Re-subscribe all registered queues after reconnection
   */
  private async resubscribeAllQueues(): Promise<void> {
    const queuesToResubscribe = Array.from(this.subscribers.entries());

    for (const [queueName, subscriber] of queuesToResubscribe) {
      try {
        this.logger.log(`Re-subscribing to queue: ${queueName}`);
        // Remove old subscriber entry before re-subscribing
        this.subscribers.delete(queueName);
        // Re-subscribe with original options and handler
        await this.subscribe(subscriber.options, subscriber.handler);
      } catch (error) {
        const errorMessage =
          error instanceof Error ? error.message : 'Unknown error';
        this.logger.error(
          `Failed to re-subscribe to queue ${queueName}: ${errorMessage}`,
        );
      }
    }
  }

  onModuleDestroy(): void {
    // Cleanup connection status subscription to prevent memory leaks
    if (this.connectionStatusSubscription) {
      this.connectionStatusSubscription.unsubscribe();
      this.logger.log('Connection status subscription cleaned up');
    }
  }

  /**
   * Publish message to RabbitMQ
   */
  async publish(
    message: string | object,
    options: PublishOptions = {},
  ): Promise<boolean> {
    try {
      const channel = await this.connectionService.getChannel();

      const messageBuffer = Buffer.from(
        typeof message === 'string' ? message : JSON.stringify(message),
      );

      const exchange = options.exchange || '';
      const routingKey = options.routingKey || '';
      const persistent = options.persistent !== false;

      // If exchange is empty and routingKey is provided, assert queue before publishing
      // This ensures the queue exists before we try to publish to it
      if (!exchange && routingKey) {
        const queueDurable =
          options.durable !== undefined
            ? options.durable
            : this.configService.get<boolean>('rabbitmq.queue.durable') !==
              false;
        const queueExclusive =
          options.exclusive !== undefined
            ? options.exclusive
            : this.configService.get<boolean>('rabbitmq.queue.exclusive') ===
              true;
        const queueAutoDelete =
          options.autoDelete !== undefined
            ? options.autoDelete
            : this.configService.get<boolean>('rabbitmq.queue.autoDelete') ===
              true;

        await channel.assertQueue(routingKey, {
          durable: queueDurable,
          exclusive: queueExclusive,
          autoDelete: queueAutoDelete,
        });
        this.logger.debug(`Queue asserted: ${routingKey}`);
      }

      const publishOptions: amqp.Options.Publish = {
        persistent,
      };

      const opts: PublishOptions = options;
      if (opts.expiration) {
        publishOptions.expiration = String(opts.expiration);
      }

      if (opts.priority !== undefined) {
        publishOptions.priority = Number(opts.priority);
      }

      if (opts.messageId) {
        publishOptions.messageId = String(opts.messageId);
      }

      if (opts.correlationId) {
        publishOptions.correlationId = String(opts.correlationId);
      }

      if (opts.replyTo) {
        publishOptions.replyTo = String(opts.replyTo);
      }

      if (opts.headers) {
        publishOptions.headers = opts.headers;
      }

      const published = channel.publish(
        exchange,
        routingKey,
        messageBuffer,
        publishOptions,
      );

      if (published) {
        this.logger.log(
          `Message published to exchange: ${exchange || '(default)'}, routingKey/queue: ${routingKey}`,
        );
      } else {
        this.logger.warn(
          `Message buffer full, message not published to exchange: ${exchange || '(default)'}, routingKey/queue: ${routingKey}`,
        );
      }

      return published;
    } catch (error) {
      this.logger.error(
        `Failed to publish message: ${(error as Error).message}`,
        error instanceof Error ? error.stack : undefined,
      );
      throw error;
    }
  }

  /**
   * Subscribe to queue with automatic re-subscription on reconnect
   */
  async subscribe(
    options: SubscribeOptions,
    handler: MessageHandler,
  ): Promise<void> {
    try {
      // Wait for connection to be ready
      if (!this.connectionService.isConnected()) {
        this.logger.warn(
          `RabbitMQ not connected yet, waiting for connection before subscribing to queue: ${options.queue}`,
        );
        // Wait for connection with timeout
        let attempts = 0;
        const maxWaitAttempts = 30; // 30 seconds max wait
        while (
          !this.connectionService.isConnected() &&
          attempts < maxWaitAttempts
        ) {
          await new Promise((resolve) => setTimeout(resolve, 1000));
          attempts++;
        }
        if (!this.connectionService.isConnected()) {
          throw new Error(
            `Failed to connect to RabbitMQ after ${maxWaitAttempts} seconds`,
          );
        }
        this.logger.log(
          `RabbitMQ connection established, proceeding with subscribe`,
        );
      }

      const channel = await this.connectionService.getChannel();
      this.logger.log(`Got channel for queue: ${options.queue}`);

      // Assert exchange if provided
      if (options.exchange) {
        const exchangeType =
          options.exchangeType ||
          this.configService.get<string>('rabbitmq.exchange.type') ||
          'topic';
        const durable =
          options.durable !== undefined
            ? options.durable
            : this.configService.get<boolean>('rabbitmq.exchange.durable') !==
              false;

        await channel.assertExchange(options.exchange, exchangeType, {
          durable,
        });

        this.logger.log(
          `Exchange asserted: ${options.exchange} (type: ${exchangeType})`,
        );
      }

      // Assert queue
      const queueDurable =
        options.durable !== undefined
          ? options.durable
          : this.configService.get<boolean>('rabbitmq.queue.durable') !== false;
      const queueExclusive =
        options.exclusive !== undefined
          ? options.exclusive
          : this.configService.get<boolean>('rabbitmq.queue.exclusive') ===
            true;
      const queueAutoDelete =
        options.autoDelete !== undefined
          ? options.autoDelete
          : this.configService.get<boolean>('rabbitmq.queue.autoDelete') ===
            true;

      await channel.assertQueue(options.queue, {
        durable: queueDurable,
        exclusive: queueExclusive,
        autoDelete: queueAutoDelete,
      });

      this.logger.log(`Queue asserted: ${options.queue}`);

      // Bind queue to exchange if provided
      if (options.exchange && options.routingKey) {
        await channel.bindQueue(
          options.queue,
          options.exchange,
          options.routingKey,
        );
        this.logger.log(
          `Queue ${options.queue} bound to exchange ${options.exchange} with routingKey: ${options.routingKey}`,
        );
      }

      // Set prefetch if provided
      if (options.prefetch) {
        await channel.prefetch(options.prefetch);
      }

      // Setup message handler with acknowledgment and optional retry logic
      const noAck = options.noAck === true;
      const enableRetry = options.enableRetry === true;
      const maxRetryCount =
        options.maxRetryCount !== undefined
          ? options.maxRetryCount
          : this.configService.get<number>('rabbitmq.queue.maxRetryCount') || 3;
      const draftQueueSuffix =
        options.draftQueueSuffix ||
        this.configService.get<string>('rabbitmq.queue.draftQueueSuffix') ||
        'draft';

      const wrappedHandler = async (msg: amqp.ConsumeMessage | null) => {
        if (!msg) {
          this.logger.warn('Received null message, skipping');
          return;
        }

        this.logger.log(
          `[MESSAGE RECEIVED] Queue: ${options.queue}, Content length: ${msg.content.length}, Delivery tag: ${String(msg.fields.deliveryTag)}`,
        );

        try {
          // Convert amqp message to interface format
          await handler({
            content: msg.content,
            fields: msg.fields as unknown as Record<string, unknown>,
            properties: msg.properties as unknown as Record<string, unknown>,
          });
          if (!noAck) {
            channel.ack(msg);
            this.logger.log(
              `Message acknowledged from queue: ${options.queue}`,
            );
          }
        } catch (error) {
          this.logger.error(
            `Error processing message from queue ${options.queue}: ${(error as Error).message}`,
            error instanceof Error ? error.stack : undefined,
          );

          if (noAck) {
            return;
          }

          // If retry is enabled, use retry logic with draft queue
          if (enableRetry) {
            // Get current retry count from message headers
            const headers = msg.properties.headers || {};
            const currentRetryCount =
              typeof headers['x-retry-count'] === 'number'
                ? headers['x-retry-count']
                : 0;
            const newRetryCount = currentRetryCount + 1;

            // Check if max retry count exceeded
            if (newRetryCount > maxRetryCount) {
              this.logger.warn(
                `Message exceeded max retry count (${maxRetryCount}), moving to draft queue. Original queue: ${options.queue}, Retry count: ${newRetryCount}`,
              );

              // Move to draft queue
              await this.moveToDraftQueue(
                channel,
                msg,
                options.queue,
                draftQueueSuffix,
                newRetryCount,
                error as Error,
              );

              // Ack original message to remove it from queue
              channel.ack(msg);
            } else {
              // Update retry count in headers and requeue
              const updatedHeaders = {
                ...headers,
                'x-retry-count': newRetryCount,
                'x-original-queue': options.queue,
                'x-last-error': (error as Error).message,
                'x-last-retry-at': new Date().toISOString(),
              };

              // Publish message back to queue with updated headers
              const republished = channel.publish(
                '',
                options.queue,
                msg.content,
                {
                  ...msg.properties,
                  headers: updatedHeaders,
                  persistent: true,
                },
              );

              if (!republished) {
                this.logger.warn(
                  `Failed to republish message to queue ${options.queue}, message buffer full`,
                );
              }

              // Ack original message (since we republished it)
              channel.ack(msg);

              this.logger.log(
                `Message requeued with retry count ${newRetryCount}/${maxRetryCount} for queue: ${options.queue}`,
              );
            }
          } else {
            // Retry disabled: just nack and requeue (standard behavior)
            channel.nack(msg, false, true);
            this.logger.log(
              `Message nacked and requeued (retry disabled) for queue: ${options.queue}`,
            );
          }
        }
      };

      // Consume messages
      this.logger.log(
        `Starting to consume messages from queue: ${options.queue}`,
      );
      // Wrap handler to avoid Promise return type issue
      const consumeHandler = (msg: amqp.ConsumeMessage | null): void => {
        void wrappedHandler(msg);
      };
      const consumeResult = await channel.consume(
        options.queue,
        consumeHandler,
        { noAck },
      );

      // Store subscriber for re-subscription on reconnect
      this.subscribers.set(options.queue, {
        options,
        handler,
        consumerTag: consumeResult.consumerTag,
      });

      this.logger.log(
        `Successfully subscribed to queue: ${options.queue} (consumerTag: ${consumeResult.consumerTag})`,
      );

      // Log all active subscribers after subscription
      const activeQueues = Array.from(this.subscribers.keys());
      this.logger.log(
        `Total active RabbitMQ subscribers: ${activeQueues.length} - Queues: [${activeQueues.join(', ')}]`,
      );
      // Note: Re-subscription on reconnection is handled by the single listener
      // in setupReconnectionListener() to prevent memory leaks
    } catch (error) {
      this.logger.error(
        `Failed to subscribe to queue ${options.queue}: ${(error as Error).message}`,
        error instanceof Error ? error.stack : undefined,
      );
      throw error;
    }
  }

  /**
   * Unsubscribe from queue
   */
  async unsubscribe(queue: string): Promise<void> {
    try {
      const subscriber = this.subscribers.get(queue);
      if (!subscriber || !subscriber.consumerTag) {
        this.logger.warn(`No active subscription found for queue: ${queue}`);
        return;
      }

      const channel = await this.connectionService.getChannel();
      await channel.cancel(subscriber.consumerTag);
      this.subscribers.delete(queue);

      this.logger.log(`Unsubscribed from queue: ${queue}`);
    } catch (error) {
      this.logger.error(
        `Failed to unsubscribe from queue ${queue}: ${(error as Error).message}`,
      );
      throw error;
    }
  }

  /**
   * Get all active subscribers
   */
  getSubscribers(): string[] {
    return Array.from(this.subscribers.keys());
  }

  /**
   * Generate queue name with prefix
   * @param queueName Queue name without prefix (e.g., 'user.create')
   * @returns Full queue name with prefix (e.g., 'local.user.create' if prefix is 'local')
   */
  getQueueName(queueName: string): string {
    if (!this.queuePrefix) {
      return queueName;
    }

    // Remove leading/trailing dots and ensure proper format
    const cleanPrefix = this.queuePrefix.trim().replace(/^\.+|\.+$/g, '');
    const cleanQueueName = queueName.trim().replace(/^\.+|\.+$/g, '');

    if (!cleanPrefix) {
      return cleanQueueName;
    }

    return `${cleanPrefix}.${cleanQueueName}`;
  }

  /**
   * Move failed message to draft queue (dead letter queue)
   */
  private async moveToDraftQueue(
    channel: amqp.Channel,
    msg: amqp.ConsumeMessage,
    originalQueue: string,
    draftSuffix: string,
    retryCount: number,
    error: Error,
  ): Promise<void> {
    try {
      // Extract base queue name (remove prefix if exists)
      let baseQueueName = originalQueue;
      if (
        this.queuePrefix &&
        originalQueue.startsWith(`${this.queuePrefix}.`)
      ) {
        baseQueueName = originalQueue.substring(this.queuePrefix.length + 1);
      }

      // Create draft queue name: baseQueueName.draft
      const draftQueueName = this.getQueueName(
        `${baseQueueName}.${draftSuffix}`,
      );

      // Assert draft queue
      await channel.assertQueue(draftQueueName, {
        durable: true,
      });

      // Prepare message with metadata
      const headers = msg.properties.headers || {};
      const draftMessage = {
        originalQueue,
        originalContent: msg.content.toString(),
        retryCount,
        failedAt: new Date().toISOString(),
        lastError: error.message,
        originalHeaders: headers,
        originalProperties: {
          messageId: msg.properties.messageId as string | undefined,
          correlationId: msg.properties.correlationId as string | undefined,
          replyTo: msg.properties.replyTo as string | undefined,
        },
      };

      // Publish to draft queue
      const published = channel.publish(
        '',
        draftQueueName,
        Buffer.from(JSON.stringify(draftMessage)),
        {
          persistent: true,
          headers: {
            'x-original-queue': originalQueue,
            'x-retry-count': retryCount,
            'x-failed-at': draftMessage.failedAt,
            'x-last-error': error.message,
          },
        },
      );

      if (published) {
        this.logger.log(
          `Message moved to draft queue: ${draftQueueName} (original: ${originalQueue})`,
        );
      } else {
        this.logger.error(
          `Failed to publish message to draft queue: ${draftQueueName}`,
        );
      }
    } catch (draftError) {
      this.logger.error(
        `Error moving message to draft queue: ${(draftError as Error).message}`,
        draftError instanceof Error ? draftError.stack : undefined,
      );
      throw draftError;
    }
  }
}
