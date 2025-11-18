import {
  Injectable,
  NestInterceptor,
  ExecutionContext,
  CallHandler,
} from '@nestjs/common';
import { Observable } from 'rxjs';
import { tap } from 'rxjs/operators';
import { Response } from 'express';
import { RateLimitService } from '../services/rate-limit.service';

/**
 * Interceptor to add rate limit information to response headers
 */
@Injectable()
export class RateLimitInterceptor implements NestInterceptor {
  constructor(private readonly rateLimitService: RateLimitService) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const response = context.switchToHttp().getResponse<Response>();

    return next.handle().pipe(
      tap(() => {
        // Add rate limit information headers to response
        // Note: These are informational headers for normal requests
        // When rate limit is exceeded, the guard will override X-RateLimit-Limit
        // and add X-RateLimit-Remaining, X-RateLimit-Reset (accurate), and Retry-After
        this.rateLimitService.setRateLimitInfoHeaders(response);
      }),
    );
  }
}
