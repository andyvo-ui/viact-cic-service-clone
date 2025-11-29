import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Response } from 'express';
import { ThrottlerLimitDetail } from '@nestjs/throttler';

export interface RateLimitConfig {
  limit: number;
  ttl: number; // in seconds
}

export interface RateLimitHeaders {
  'X-RateLimit-Limit': string;
  'X-RateLimit-Remaining': string;
  'X-RateLimit-Reset': string;
  'Retry-After': string;
}

export interface RateLimitInfoHeaders {
  'X-RateLimit-Limit': string;
  'X-RateLimit-Window': string;
  'X-RateLimit-Policy': string;
}

/**
 * Service to manage rate limit configuration and headers
 */
@Injectable()
export class RateLimitService {
  constructor(private readonly configService: ConfigService) {}

  /**
   * Get rate limit configuration from config service
   */
  getConfig(): RateLimitConfig {
    const limit =
      this.configService.get<number>('security.throttler.limit') || 100;
    const ttl = this.configService.get<number>('security.throttler.ttl') || 60;

    return { limit, ttl };
  }

  /**
   * Calculate time to expire in seconds from ThrottlerLimitDetail
   * Handles edge cases and provides fallback to TTL
   */
  calculateTimeToExpireSeconds(
    timeToExpireMs: number,
    ttlSeconds: number,
  ): number {
    const ttlMs = ttlSeconds * 1000;

    // If timeToExpire is 0, invalid, or suspiciously small (< 1s when TTL is >= 10s),
    // use TTL as fallback to provide meaningful retry-after value
    if (timeToExpireMs <= 0 || timeToExpireMs > ttlMs) {
      // Invalid or unexpected value, use TTL as fallback
      return Math.ceil(ttlMs / 1000);
    } else if (timeToExpireMs < 1000 && ttlSeconds >= 10) {
      // Suspiciously small value (< 1s) when TTL is large (>= 10s)
      // This likely indicates window just reset or calculation issue
      // Use TTL to provide meaningful retry-after
      return Math.ceil(ttlMs / 1000);
    } else {
      // Use actual remaining time
      let timeToExpireSeconds = Math.ceil(timeToExpireMs / 1000);
      // Ensure at least 1 second for Retry-After header (RFC 7231 requirement)
      if (timeToExpireSeconds === 0 && timeToExpireMs > 0) {
        timeToExpireSeconds = 1;
      }
      return timeToExpireSeconds;
    }
  }

  /**
   * Calculate reset time (Unix timestamp in seconds)
   */
  calculateResetTime(timeToExpireSeconds: number): number {
    const currentTimeSeconds = Math.floor(Date.now() / 1000);
    return currentTimeSeconds + timeToExpireSeconds;
  }

  /**
   * Set rate limit headers when limit is exceeded
   */
  setRateLimitExceededHeaders(
    response: Response,
    throttlerLimitDetail: ThrottlerLimitDetail,
  ): void {
    const config = this.getConfig();
    const limit = throttlerLimitDetail.limit;
    const totalHits = throttlerLimitDetail.totalHits || 0;
    const remaining = Math.max(0, limit - totalHits);
    const timeToExpireMs = throttlerLimitDetail.timeToExpire || 0;

    // Use TTL from throttlerLimitDetail if available (for custom configs),
    // otherwise fall back to default config TTL
    const ttlMs = throttlerLimitDetail.ttl || config.ttl * 1000;
    const ttlSeconds = Math.ceil(ttlMs / 1000);

    const timeToExpireSeconds = this.calculateTimeToExpireSeconds(
      timeToExpireMs,
      ttlSeconds,
    );
    const resetTime = this.calculateResetTime(timeToExpireSeconds);

    response.setHeader('X-RateLimit-Limit', limit.toString());
    response.setHeader('X-RateLimit-Remaining', remaining.toString());
    response.setHeader('X-RateLimit-Reset', resetTime.toString());
    response.setHeader('Retry-After', timeToExpireSeconds.toString());
  }

  /**
   * Set rate limit info headers for normal requests
   */
  setRateLimitInfoHeaders(response: Response): void {
    const config = this.getConfig();

    response.setHeader('X-RateLimit-Limit', config.limit.toString());
    response.setHeader('X-RateLimit-Window', `${config.ttl}s`);
    response.setHeader('X-RateLimit-Policy', `${config.limit};w=${config.ttl}`);
  }

  /**
   * Set rate limit headers as fallback (when guard didn't set them)
   */
  setRateLimitFallbackHeaders(response: Response): void {
    const config = this.getConfig();
    const resetTime = this.calculateResetTime(config.ttl);

    response.setHeader('X-RateLimit-Limit', config.limit.toString());
    response.setHeader('X-RateLimit-Remaining', '0');
    response.setHeader('X-RateLimit-Reset', resetTime.toString());
    response.setHeader('Retry-After', config.ttl.toString());
  }
}
