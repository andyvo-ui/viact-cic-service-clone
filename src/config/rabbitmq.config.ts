import { registerAs } from '@nestjs/config';

export default registerAs('rabbitmq', () => ({
  url:
    process.env.RABBITMQ_URL ||
    `amqp://${process.env.RABBITMQ_USERNAME || 'guest'}:${process.env.RABBITMQ_PASSWORD || 'guest'}@${process.env.RABBITMQ_HOST || 'localhost'}:${process.env.RABBITMQ_PORT || 5672}`,
  host: process.env.RABBITMQ_HOST || 'localhost',
  port: process.env.RABBITMQ_PORT
    ? parseInt(process.env.RABBITMQ_PORT, 10)
    : 5672,
  username: process.env.RABBITMQ_USERNAME || 'guest',
  password: process.env.RABBITMQ_PASSWORD || 'guest',
  vhost: process.env.RABBITMQ_VHOST || '/',
  // Connection retry configuration
  retry: {
    maxAttempts: process.env.RABBITMQ_RETRY_MAX_ATTEMPTS
      ? parseInt(process.env.RABBITMQ_RETRY_MAX_ATTEMPTS, 10)
      : 10000,
    delay: process.env.RABBITMQ_RETRY_DELAY
      ? parseInt(process.env.RABBITMQ_RETRY_DELAY, 10)
      : 2000, // 2 seconds
    exponentialBackoff: process.env.RABBITMQ_RETRY_EXPONENTIAL === 'true',
  },
  // Channel configuration
  channel: {
    prefetch: process.env.RABBITMQ_PREFETCH
      ? parseInt(process.env.RABBITMQ_PREFETCH, 10)
      : 10,
  },
  // Queue configuration
  queue: {
    prefix: process.env.RABBITMQ_QUEUE_PREFIX || 'local', // Queue name prefix (e.g., 'local', 'dev', 'prod')
    durable: process.env.RABBITMQ_QUEUE_DURABLE !== 'false', // default: true
    exclusive: process.env.RABBITMQ_QUEUE_EXCLUSIVE === 'true', // default: false
    autoDelete: process.env.RABBITMQ_QUEUE_AUTO_DELETE === 'true', // default: false
    maxRetryCount: process.env.RABBITMQ_QUEUE_MAX_RETRY_COUNT
      ? parseInt(process.env.RABBITMQ_QUEUE_MAX_RETRY_COUNT, 10)
      : 3, // Maximum number of retry attempts before moving to draft queue
    draftQueueSuffix: process.env.RABBITMQ_QUEUE_DRAFT_SUFFIX || 'draft', // Suffix for dead letter queue (e.g., 'user.create.draft')
  },
  // Exchange configuration
  exchange: {
    durable: process.env.RABBITMQ_EXCHANGE_DURABLE !== 'false', // default: true
    type: process.env.RABBITMQ_EXCHANGE_TYPE || 'topic', // direct, topic, fanout, headers
  },
}));
