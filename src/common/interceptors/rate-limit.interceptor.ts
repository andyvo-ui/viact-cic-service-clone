import {
  Injectable,
  NestInterceptor,
  ExecutionContext,
  CallHandler,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Observable } from 'rxjs';
import { tap } from 'rxjs/operators';
import { Response } from 'express';
import { RateLimitService } from '../services/rate-limit.service';
import {
  CUSTOM_THROTTLE_KEY,
  CustomThrottleConfig,
} from '../decorators/custom-throttle.decorator';

/**
 * Interceptor to add rate limit information to response headers
 */
@Injectable()
export class RateLimitInterceptor implements NestInterceptor {
  constructor(
    private readonly rateLimitService: RateLimitService,
    private readonly reflector: Reflector,
  ) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const response = context.switchToHttp().getResponse<Response>();

    return next.handle().pipe(
      tap(() => {
        // Check if custom throttle config exists
        const customConfig =
          this.reflector.getAllAndOverride<CustomThrottleConfig>(
            CUSTOM_THROTTLE_KEY,
            [context.getHandler(), context.getClass()],
          );

        if (customConfig) {
          // Set headers for custom throttle config
          response.setHeader(
            'X-RateLimit-Limit',
            customConfig.limit.toString(),
          );
          response.setHeader('X-RateLimit-Window', `${customConfig.ttl}s`);
          response.setHeader(
            'X-RateLimit-Policy',
            `${customConfig.limit};w=${customConfig.ttl}`,
          );
        } else {
          // Use default rate limit headers
          this.rateLimitService.setRateLimitInfoHeaders(response);
        }
      }),
    );
  }
}
