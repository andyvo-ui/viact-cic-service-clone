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

      const exchange = (options.exchange || '').trim();
      const rawRoutingKey = options.routingKey || '';
      const routingKey =
        exchange === ''
          ? this.getQueueName(rawRoutingKey)
          : rawRoutingKey.trim();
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

      if (!published) {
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
    const queueName = this.getQueueName(options.queue);

    try {
      // Wait for connection to be ready
      if (!this.connectionService.isConnected()) {
        this.logger.warn(
          `RabbitMQ not connected yet, waiting for connection before subscribing to queue: ${queueName}`,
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
      }

      const channel = await this.connectionService.getChannel();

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

      await channel.assertQueue(queueName, {
        durable: queueDurable,
        exclusive: queueExclusive,
        autoDelete: queueAutoDelete,
      });

      // Bind queue to exchange if provided
      if (options.exchange && options.routingKey) {
        await channel.bindQueue(
          queueName,
          options.exchange,
          options.routingKey,
        );
      }

      // Set prefetch if provided
      const prefetchValue =
        options.prefetch ??
        this.configService.get<number>('rabbitmq.channel.prefetch');
      if (prefetchValue !== undefined && prefetchValue !== null) {
        await channel.prefetch(prefetchValue);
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

        try {
          // Convert amqp message to interface format
          await handler({
            content: msg.content,
            fields: msg.fields as unknown as Record<string, unknown>,
            properties: msg.properties as unknown as Record<string, unknown>,
          });
          if (!noAck) {
            channel.ack(msg);
          }
        } catch (error) {
          this.logger.error(
            `Error processing message from queue ${queueName}: ${(error as Error).message}`,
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
                queueName,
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
                'x-original-queue': queueName,
                'x-last-error': (error as Error).message,
                'x-last-retry-at': new Date().toISOString(),
              };

              // Publish message back to queue with updated headers
              const republished = channel.publish('', queueName, msg.content, {
                ...msg.properties,
                headers: updatedHeaders,
                persistent: true,
              });

              if (!republished) {
                this.logger.warn(
                  `Failed to republish message to queue ${queueName}, message buffer full`,
                );
              }

              // Ack original message (since we republished it)
              channel.ack(msg);
            }
          } else {
            // Retry disabled: just nack and requeue (standard behavior)
            channel.nack(msg, false, true);
          }
        }
      };

      // Wrap handler to avoid Promise return type issue
      const consumeHandler = (msg: amqp.ConsumeMessage | null): void => {
        void wrappedHandler(msg);
      };
      const consumeResult = await channel.consume(queueName, consumeHandler, {
        noAck,
      });

      // Store subscriber for re-subscription on reconnect
      const subscribeOptions: SubscribeOptions = {
        ...options,
        queue: queueName,
      };
      this.subscribers.set(queueName, {
        options: subscribeOptions,
        handler,
        consumerTag: consumeResult.consumerTag,
      });

      // Log all active subscribers after subscription
      const activeQueues = Array.from(this.subscribers.keys());
      this.logger.log(
        `Total active RabbitMQ subscribers: ${activeQueues.length} - Queues: [${activeQueues.join(', ')}]`,
      );
      // Note: Re-subscription on reconnection is handled by the single listener
      // in setupReconnectionListener() to prevent memory leaks
    } catch (error) {
      this.logger.error(
        `Failed to subscribe to queue ${queueName}: ${(error as Error).message}`,
        error instanceof Error ? error.stack : undefined,
      );
      throw error;
    }
  }

  /**
   * Unsubscribe from queue
   */
  async unsubscribe(queue: string): Promise<void> {
    const queueName = this.getQueueName(queue);
    try {
      const subscriber = this.subscribers.get(queueName);
      if (!subscriber || !subscriber.consumerTag) {
        this.logger.warn(
          `No active subscription found for queue: ${queueName}`,
        );
        return;
      }

      const channel = await this.connectionService.getChannel();
      await channel.cancel(subscriber.consumerTag);
      this.subscribers.delete(queueName);
    } catch (error) {
      this.logger.error(
        `Failed to unsubscribe from queue ${queueName}: ${(error as Error).message}`,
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
    const cleanQueueName = (queueName || '').trim().replace(/^\.+|\.+$/g, '');

    if (!this.queuePrefix) {
      return cleanQueueName;
    }

    // Remove leading/trailing dots and ensure proper format
    const cleanPrefix = this.queuePrefix.trim().replace(/^\.+|\.+$/g, '');

    if (!cleanPrefix || !cleanQueueName) {
      return cleanQueueName;
    }

    if (cleanQueueName.startsWith(`${cleanPrefix}.`)) {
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

      if (!published) {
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
