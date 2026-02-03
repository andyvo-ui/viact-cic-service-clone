import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { UmsAuthGuard } from '../../../src/modules/auth/guards/ums-auth.guard';

/**
 * Mock Auth Guard that bypasses authentication for E2E tests
 * Always returns true to allow all requests
 */
@Injectable()
export class MockAuthGuard implements CanActivate {
  constructor(private reflector?: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    // Bypass authentication - always allow
    return true;
  }
}

/**
 * Override UmsAuthGuard with MockAuthGuard in test module
 * Usage in test:
 * ```typescript
 * .overrideGuard(UmsAuthGuard)
 * .useClass(MockAuthGuard)
 * ```
 */
export { MockAuthGuard as MockUmsAuthGuard };

