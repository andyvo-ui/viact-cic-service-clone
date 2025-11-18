import {
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Subject, Observable } from 'rxjs';
import {
  IMessageQueueConnectionService,
  ConnectionStatus,
} from '../../../common/interfaces/message-queue.interface';
import * as amqp from 'amqplib';

export interface RabbitMQConnectionConfig {
  url: string;
  retry: {
    maxAttempts: number;
    delay: number;
    exponentialBackoff: boolean;
  };
}

@Injectable()
export class RabbitMQConnectionService
  implements OnModuleInit, OnModuleDestroy, IMessageQueueConnectionService
{
  private readonly logger = new Logger(RabbitMQConnectionService.name);
  private connection: amqp.ChannelModel | null = null;
  private channel: amqp.Channel | null = null;
  private reconnectAttempts = 0;
  private reconnectTimer: NodeJS.Timeout | null = null;
  private isConnecting = false;
  private isShuttingDown = false;
  private readonly connectionStatusSubject = new Subject<ConnectionStatus>();
  public readonly connectionStatus$: Observable<ConnectionStatus> =
    this.connectionStatusSubject.asObservable();
  private readonly connectionConfig: RabbitMQConnectionConfig;

  constructor(private readonly configService: ConfigService) {
    this.connectionConfig = this.configService.get<RabbitMQConnectionConfig>(
      'rabbitmq',
    ) as RabbitMQConnectionConfig;
  }

  async onModuleInit(): Promise<void> {
    await this.connect();
  }

  async onModuleDestroy(): Promise<void> {
    this.isShuttingDown = true;
    await this.disconnect();
    // Complete the subject to prevent memory leaks
    this.connectionStatusSubject.complete();
  }

  /**
   * Connect to RabbitMQ with retry logic
   */
  async connect(): Promise<void> {
    if (this.isConnecting || this.isShuttingDown) {
      return;
    }

    this.isConnecting = true;

    try {
      this.logger.log(
        `Connecting to RabbitMQ (attempt ${this.reconnectAttempts + 1}/${this.connectionConfig.retry.maxAttempts})...`,
      );

      this.connection = await amqp.connect(this.connectionConfig.url);
      this.channel = await this.connection.createChannel();

      // Set prefetch if configured
      const prefetch = this.configService.get<number>(
        'rabbitmq.channel.prefetch',
      );
      if (prefetch) {
        await this.channel.prefetch(prefetch);
      }

      this.setupConnectionHandlers();
      this.reconnectAttempts = 0;
      this.isConnecting = false;

      this.logger.log('Successfully connected to RabbitMQ');
      this.connectionStatusSubject.next({ connected: true });
    } catch (error) {
      this.isConnecting = false;
      const err = error as Error;
      this.logger.error(`Failed to connect to RabbitMQ: ${err.message}`);

      if (
        this.reconnectAttempts < this.connectionConfig.retry.maxAttempts &&
        !this.isShuttingDown
      ) {
        this.scheduleReconnect();
      } else {
        this.logger.error(
          `Max reconnection attempts (${this.connectionConfig.retry.maxAttempts}) reached. Stopping reconnection attempts.`,
        );
        this.connectionStatusSubject.next({ connected: false, error: err });
      }
    }
  }

  /**
   * Schedule reconnection with exponential backoff
   */
  private scheduleReconnect(): void {
    this.reconnectAttempts++;

    let delay = this.connectionConfig.retry.delay;
    if (this.connectionConfig.retry.exponentialBackoff) {
      delay = delay * Math.pow(2, this.reconnectAttempts - 1);
    }

    this.logger.log(
      `Scheduling reconnection in ${delay}ms (attempt ${this.reconnectAttempts}/${this.connectionConfig.retry.maxAttempts})...`,
    );

    this.reconnectTimer = setTimeout(() => {
      void this.connect();
    }, delay);
  }

  /**
   * Setup connection and channel error handlers
   */
  private setupConnectionHandlers(): void {
    if (this.connection) {
      this.connection.on('error', (error: Error) => {
        this.logger.error(`RabbitMQ connection error: ${error.message}`);
        this.connectionStatusSubject.next({ connected: false, error });
        this.handleDisconnect();
      });

      this.connection.on('close', () => {
        this.logger.warn('RabbitMQ connection closed');
        this.connectionStatusSubject.next({ connected: false });
        this.handleDisconnect();
      });
    }

    if (this.channel) {
      this.channel.on('error', (error: Error) => {
        this.logger.error(`RabbitMQ channel error: ${error.message}`);
      });

      this.channel.on('close', () => {
        this.logger.warn('RabbitMQ channel closed');
        if (this.connection && !this.isShuttingDown) {
          // Try to recreate channel
          void this.recreateChannel();
        }
      });
    }
  }

  /**
   * Handle disconnection and attempt to reconnect
   */
  private handleDisconnect(): void {
    // Clear existing handlers to prevent memory leaks
    if (this.connection) {
      this.connection.removeAllListeners();
    }
    if (this.channel) {
      this.channel.removeAllListeners();
    }

    this.connection = null;
    this.channel = null;

    if (!this.isShuttingDown && !this.isConnecting) {
      this.scheduleReconnect();
    }
  }

  /**
   * Recreate channel after it closes
   */
  private async recreateChannel(): Promise<void> {
    if (!this.connection || this.isShuttingDown) {
      return;
    }

    try {
      this.channel = await this.connection.createChannel();
      const prefetch = this.configService.get<number>(
        'rabbitmq.channel.prefetch',
      );
      if (prefetch) {
        await this.channel.prefetch(prefetch);
      }
      this.setupConnectionHandlers();
      this.logger.log('RabbitMQ channel recreated successfully');
    } catch (error) {
      this.logger.error(
        `Failed to recreate channel: ${(error as Error).message}`,
      );
    }
  }

  /**
   * Get current channel, reconnect if needed
   */
  async getChannel(): Promise<amqp.Channel> {
    // Wait for connection if currently connecting
    while (this.isConnecting && !this.isShuttingDown) {
      await new Promise((resolve) => setTimeout(resolve, 100));
    }

    if (!this.connection || !this.channel) {
      if (!this.isShuttingDown) {
        await this.connect();
      }
    }

    if (!this.channel) {
      throw new Error('RabbitMQ channel is not available');
    }

    return this.channel;
  }

  /**
   * Get current connection
   */
  getConnection(): amqp.ChannelModel | null {
    return this.connection;
  }

  /**
   * Check if connected
   */
  isConnected(): boolean {
    return this.connection !== null && this.channel !== null;
  }

  /**
   * Disconnect from RabbitMQ
   */
  async disconnect(): Promise<void> {
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }

    try {
      if (this.channel) {
        await this.channel.close();
        this.channel = null;
      }

      if (this.connection) {
        await this.connection.close();
        this.connection = null;
      }

      this.logger.log('Disconnected from RabbitMQ');
    } catch (error) {
      this.logger.error(
        `Error disconnecting from RabbitMQ: ${(error as Error).message}`,
      );
    }
  }
}
