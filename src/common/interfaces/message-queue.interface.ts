/**
 * Message Queue Interface
 * Abstract interface for message queue operations
 * Allows easy swapping between different message queue implementations (RabbitMQ, Kafka, etc.)
 */

export interface PublishOptions {
  exchange?: string;
  routingKey?: string;
  persistent?: boolean;
  expiration?: string;
  priority?: number;
  messageId?: string;
  correlationId?: string;
  replyTo?: string;
  headers?: Record<string, unknown>;
  // Queue options (used when publishing directly to queue without exchange)
  durable?: boolean;
  exclusive?: boolean;
  autoDelete?: boolean;
}

export interface SubscribeOptions {
  queue: string;
  exchange?: string;
  routingKey?: string;
  exchangeType?: 'direct' | 'topic' | 'fanout' | 'headers';
  durable?: boolean;
  exclusive?: boolean;
  autoDelete?: boolean;
  prefetch?: number;
  noAck?: boolean;
  // Retry and draft queue options
  enableRetry?: boolean; // Enable retry logic with draft queue (default: false)
  maxRetryCount?: number; // Maximum retry attempts (only used if enableRetry is true, overrides config)
  draftQueueSuffix?: string; // Suffix for draft queue (only used if enableRetry is true, overrides config)
}

export type MessageHandler = (message: {
  content: Buffer;
  fields: Record<string, unknown>;
  properties: Record<string, unknown>;
}) => Promise<void>;

/**
 * Abstract Message Queue Service Interface
 */
export interface IMessageQueueService {
  /**
   * Publish a message to the message queue
   * @param message Message content (string or object)
   * @param options Publish options
   * @returns Promise<boolean> True if message was published successfully
   */
  publish(message: string | object, options?: PublishOptions): Promise<boolean>;

  /**
   * Subscribe to a queue
   * @param options Subscribe options
   * @param handler Message handler function
   * @returns Promise<void>
   */
  subscribe(options: SubscribeOptions, handler: MessageHandler): Promise<void>;

  /**
   * Unsubscribe from a queue
   * @param queue Queue name
   * @returns Promise<void>
   */
  unsubscribe(queue: string): Promise<void>;

  /**
   * Get all active subscribers
   * @returns string[] Array of queue names
   */
  getSubscribers(): string[];

  /**
   * Generate queue name with prefix (if applicable)
   * @param queueName Queue name without prefix (e.g., 'user.create')
   * @returns Full queue name with prefix (e.g., 'local.user.create' if prefix is configured)
   */
  getQueueName(queueName: string): string;
}

/**
 * Message Queue Connection Status
 */
export interface ConnectionStatus {
  connected: boolean;
  error?: Error;
}

/**
 * Abstract Message Queue Connection Service Interface
 */
export interface IMessageQueueConnectionService {
  /**
   * Connect to message queue
   * @returns Promise<void>
   */
  connect(): Promise<void>;

  /**
   * Disconnect from message queue
   * @returns Promise<void>
   */
  disconnect(): Promise<void>;

  /**
   * Check if connected
   * @returns boolean
   */
  isConnected(): boolean;

  /**
   * Get connection status observable
   * @returns Observable<ConnectionStatus>
   */
  connectionStatus$: import('rxjs').Observable<ConnectionStatus>;
}
