import {
  Injectable,
  NestInterceptor,
  ExecutionContext,
  CallHandler,
} from '@nestjs/common';
import { Observable } from 'rxjs';
import { tap } from 'rxjs/operators';
import { Response } from 'express';
import { ConfigService } from '@nestjs/config';

/**
 * Interceptor to add rate limit information to response headers
 */
@Injectable()
export class RateLimitInterceptor implements NestInterceptor {
  constructor(private readonly configService: ConfigService) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const response = context.switchToHttp().getResponse<Response>();
    const ttl = this.configService.get<number>('security.throttler.ttl') || 60;
    const limit =
      this.configService.get<number>('security.throttler.limit') || 100;

    return next.handle().pipe(
      tap(() => {
        // Add rate limit headers to response
        response.setHeader('X-RateLimit-Limit', limit);
        response.setHeader('X-RateLimit-Window', `${ttl}s`);
        response.setHeader('X-RateLimit-Policy', `${limit};w=${ttl}`);
      }),
    );
  }
}
