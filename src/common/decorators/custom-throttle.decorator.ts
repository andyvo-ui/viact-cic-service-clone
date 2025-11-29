import { applyDecorators, SetMetadata } from '@nestjs/common';

export const CUSTOM_THROTTLE_KEY = 'customThrottle';

// Throttler metadata keys (matching @nestjs/throttler constants)
// Default throttler name is 'default', so we append it to the key
const THROTTLER_LIMIT = 'THROTTLER:LIMIT';
const THROTTLER_TTL = 'THROTTLER:TTL';
const DEFAULT_THROTTLER_NAME = 'default';

export interface CustomThrottleConfig {
  limit: number; // Maximum number of requests
  ttl: number; // Time window in seconds
}

/**
 * Decorator to apply custom rate limit to a specific API endpoint
 * Uses the built-in ThrottlerGuard metadata keys for compatibility
 * @param config Rate limit configuration with limit and ttl
 * @param config.limit Maximum number of requests allowed
 * @param config.ttl Time window in seconds
 * @example
 * @CustomThrottle({ limit: 10, ttl: 60 }) // 10 requests per 60 seconds
 * @Get('example')
 * getExample() {
 *   return 'example';
 * }
 */
export const CustomThrottle = (config: CustomThrottleConfig) => {
  return applyDecorators(
    // Use the built-in Throttler metadata keys
    // ThrottlerGuard appends throttler name to the key, default is 'default'
    SetMetadata(`${THROTTLER_LIMIT}${DEFAULT_THROTTLER_NAME}`, config.limit),
    // Set TTL (in milliseconds for ThrottlerGuard)
    SetMetadata(`${THROTTLER_TTL}${DEFAULT_THROTTLER_NAME}`, config.ttl * 1000),
    // Also set our custom key for reference
    SetMetadata(CUSTOM_THROTTLE_KEY, config),
  );
};
