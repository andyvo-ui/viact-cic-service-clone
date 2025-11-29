import { ExecutionContext, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import {
  ThrottlerGuard,
  ThrottlerException,
  ThrottlerLimitDetail,
} from '@nestjs/throttler';
import type {
  ThrottlerModuleOptions,
  ThrottlerStorage,
} from '@nestjs/throttler';
import { Response } from 'express';
import { SKIP_THROTTLE_KEY } from '../decorators/skip-throttle.decorator';
import {
  CUSTOM_THROTTLE_KEY,
  CustomThrottleConfig,
} from '../decorators/custom-throttle.decorator';
import { RateLimitService } from '../services/rate-limit.service';

@Injectable()
export class ThrottlerBehindProxyGuard extends ThrottlerGuard {
  constructor(
    options: ThrottlerModuleOptions,
    storageService: ThrottlerStorage,
    reflector: Reflector,
    private readonly rateLimitService: RateLimitService,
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

  /**
   * Get custom throttle configuration from decorator metadata
   * This is used by the interceptor to set custom headers
   */
  protected getCustomThrottleConfig(
    context: ExecutionContext,
  ): CustomThrottleConfig | null {
    return (
      this.reflector.getAllAndOverride<CustomThrottleConfig>(
        CUSTOM_THROTTLE_KEY,
        [context.getHandler(), context.getClass()],
      ) ?? null
    );
  }

  protected async throwThrottlingException(
    context: ExecutionContext,
    throttlerLimitDetail: ThrottlerLimitDetail,
  ): Promise<void> {
    const response = context.switchToHttp().getResponse<Response>();

    // Set rate limit headers using service
    this.rateLimitService.setRateLimitExceededHeaders(
      response,
      throttlerLimitDetail,
    );

    // Satisfy linter: method is async to match base class signature
    await Promise.resolve();
    throw new ThrottlerException();
  }
}
