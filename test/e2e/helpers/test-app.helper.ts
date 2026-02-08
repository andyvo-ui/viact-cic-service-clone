/**
 * Test Application Factory for E2E Tests
 * Creates NestJS test app from AppModule with necessary provider overrides
 */
import * as dotenv from 'dotenv';
import * as path from 'path';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { AppModule } from '../../../src/app.module';
import { TransformInterceptor } from '../../../src/common/interceptors/transform.interceptor';
import { LoggingInterceptor } from '../../../src/common/interceptors/logging.interceptor';

// Load environment variables from .env.development
dotenv.config({
  path: path.resolve(process.cwd(), '.env.development'),
});

/**
 * No-op Message Queue Connection Service stub
 * Prevents RabbitMQ connection attempts during E2E tests
 */
const mockMessageQueueConnectionService = {
  connect: jest.fn().mockResolvedValue(undefined),
  disconnect: jest.fn().mockResolvedValue(undefined),
  isConnected: jest.fn().mockReturnValue(false),
  connectionStatus$: {
    subscribe: jest.fn(),
    pipe: jest.fn().mockReturnThis(),
  },
  getChannel: jest.fn().mockResolvedValue(null),
  getConnection: jest.fn().mockReturnValue(null),
  onModuleInit: jest.fn().mockResolvedValue(undefined),
  onModuleDestroy: jest.fn().mockResolvedValue(undefined),
};

/**
 * No-op Message Queue Service stub
 */
const mockMessageQueueService = {
  publish: jest.fn().mockResolvedValue(true),
  subscribe: jest.fn().mockResolvedValue(undefined),
  unsubscribe: jest.fn().mockResolvedValue(undefined),
  getSubscribers: jest.fn().mockReturnValue([]),
  getQueueName: jest.fn((name: string) => name),
};

/**
 * No-op ClickHouse Service stub
 * Prevents ClickHouse connection attempts during E2E tests
 */
const mockClickHouseService = {
  query: jest.fn().mockResolvedValue([]),
  insert: jest.fn().mockResolvedValue(undefined),
  getClient: jest.fn().mockReturnValue(null),
  ping: jest.fn().mockResolvedValue(true),
  onModuleInit: jest.fn().mockResolvedValue(undefined),
  onModuleDestroy: jest.fn().mockResolvedValue(undefined),
};

/**
 * Create test application with real auth (uses actual UMS tokens)
 * and stubbed external services (RabbitMQ, ClickHouse)
 */
export async function createTestApp(): Promise<INestApplication> {
  // Ensure UMS host is set for AuthService.issueToken (derive from OAUTH_HOST if needed)
  if (!process.env.UMS_HOST && process.env.OAUTH_HOST) {
    try {
      process.env.UMS_HOST = new URL(process.env.OAUTH_HOST).origin;
    } catch {
      // ignore invalid URL
    }
  }

  const moduleFixture: TestingModule = await Test.createTestingModule({
    imports: [AppModule],
  })
    // Override MQ services to prevent connection attempts
    .overrideProvider('IMessageQueueConnectionService')
    .useValue(mockMessageQueueConnectionService)
    .overrideProvider('IMessageQueueService')
    .useValue(mockMessageQueueService)
    // Override ClickHouse to prevent connection attempts
    .overrideProvider('ClickHouseService')
    .useValue(mockClickHouseService)
    .compile();

  const app = moduleFixture.createNestApplication();

  // Apply global pipes (matching main.ts configuration)
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      transformOptions: {
        enableImplicitConversion: true,
      },
    }),
  );

  // Apply global interceptors (matching main.ts configuration)
  app.useGlobalInterceptors(
    new LoggingInterceptor(),
    new TransformInterceptor(),
  );

  await app.init();
  return app;
}

/**
 * Close test application gracefully
 */
export async function closeTestApp(app: INestApplication): Promise<void> {
  await app.close();
}

/**
 * Get test data configuration from environment
 */
export function getTestDataConfig(): {
  siteId: string;
  cicSiteId: number;
} {
  const siteId = process.env.E2E_DEVICE_SITE_ID || 'XPC';
  const cicSiteId = process.env.E2E_DEVICE_CIC_SITE_ID
    ? parseInt(process.env.E2E_DEVICE_CIC_SITE_ID, 10)
    : 1001;

  return { siteId, cicSiteId };
}

/**
 * Validate required environment variables are set
 */
export function validateE2eEnvironment(): void {
  const required = [
    'OAUTH_HOST',
    'E2E_UMS_CLIENT_ID',
    'E2E_UMS_CLIENT_SECRET',
    'DATABASE_HOST',
    'DATABASE_USERNAME',
    'DATABASE_PASSWORD',
    'DATABASE_SCHEMA',
  ];

  const missing = required.filter((key) => !process.env[key]);

  if (missing.length > 0) {
    throw new Error(
      `Missing required E2E environment variables: ${missing.join(', ')}\n` +
        'See test/e2e/README.md for configuration instructions.',
    );
  }
}
