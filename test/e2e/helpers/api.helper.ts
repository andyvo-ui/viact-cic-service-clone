import { INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../../../src/app.module';
import { UmsAuthGuard } from '../../../src/modules/auth/guards/ums-auth.guard';
import { MockAuthGuard } from './auth.helper';

/**
 * Create test NestJS application for E2E tests
 * Bypasses authentication using MockAuthGuard
 */
export async function createTestApp(): Promise<INestApplication> {
  const moduleFixture: TestingModule = await Test.createTestingModule({
    imports: [AppModule],
  })
    .overrideGuard(UmsAuthGuard)
    .useClass(MockAuthGuard)
    .compile();

  const app = moduleFixture.createNestApplication();
  await app.init();
  return app;
}

/**
 * Make authenticated request (with mock auth, always succeeds)
 */
export function makeRequest(app: INestApplication): ReturnType<typeof request> {
  return request(app.getHttpServer());
}

/**
 * Make request with authorization header (for consistency with spec)
 * Even though auth is bypassed, we include it to match real API behavior
 */
export function makeAuthenticatedRequest(
  app: INestApplication,
): ReturnType<typeof request> {
  // eslint-disable-next-line @typescript-eslint/no-unsafe-argument, @typescript-eslint/no-unsafe-member-access
  return request(app.getHttpServer()).set(
    'authorization',
    'Bearer mock-test-token',
  );
}

/**
 * Close test application
 */
export async function closeTestApp(app: INestApplication): Promise<void> {
  await app.close();
}
