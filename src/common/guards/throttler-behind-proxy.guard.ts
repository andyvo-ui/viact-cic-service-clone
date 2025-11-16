import { ExecutionContext, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ThrottlerGuard } from '@nestjs/throttler';
import type {
  ThrottlerModuleOptions,
  ThrottlerStorage,
} from '@nestjs/throttler';
import { SKIP_THROTTLE_KEY } from '../decorators/skip-throttle.decorator';

@Injectable()
export class ThrottlerBehindProxyGuard extends ThrottlerGuard {
  constructor(
    options: ThrottlerModuleOptions,
    storageService: ThrottlerStorage,
    reflector: Reflector,
  ) {
    super(options, storageService, reflector);
  }

  protected async getTracker(req: Record<string, unknown>): Promise<string> {
    // Use X-Forwarded-For header if behind proxy, otherwise use IP
    const headers = req['headers'] as Record<string, unknown> | undefined;
    const forwarded = headers?.['x-forwarded-for'];
    if (forwarded && typeof forwarded === 'string') {
      return await Promise.resolve(forwarded.split(',')[0].trim());
    }
    const ip = req['ip'] as string | undefined;
    const socket = req['socket'] as { remoteAddress?: string } | undefined;
    return await Promise.resolve(ip || socket?.remoteAddress || 'unknown');
  }

  protected async shouldSkip(context: ExecutionContext): Promise<boolean> {
    return (
      (this.reflector.getAllAndOverride<boolean>(SKIP_THROTTLE_KEY, [
        context.getHandler(),
        context.getClass(),
      ]) ??
        false) ||
      (await super.shouldSkip(context))
    );
  }
}
