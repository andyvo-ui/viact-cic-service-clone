import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';

/**
 * Mock Auth Guard that bypasses authentication for E2E tests
 * Always returns true to allow all requests
 */
@Injectable()
export class MockAuthGuard implements CanActivate {
  constructor(private readonly reflector?: Reflector) {}

  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  canActivate(_context: ExecutionContext): boolean {
    // Bypass authentication - always allow
    // _context is unused but required by interface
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
