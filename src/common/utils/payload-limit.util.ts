import * as express from 'express';
import { Logger } from '@nestjs/common';
import { ResponseCode } from '../constants/response-code.constant';

export interface RequestLimitsConfig {
  json: string;
  urlencoded: string;
}

/**
 * Configure Express body parser with size limits
 * Only parse body for methods that typically have request bodies (POST, PUT, PATCH, DELETE)
 * This improves performance by skipping body parsing for GET, HEAD, OPTIONS requests
 * @param expressInstance Express application instance
 * @param requestLimits Request size limits configuration
 */
export function configureBodyParserLimits(
  expressInstance: express.Application,
  requestLimits: RequestLimitsConfig,
): void {
  // Methods that typically have request bodies
  const methodsWithBody = ['POST', 'PUT', 'PATCH', 'DELETE'];

  // Configure JSON body parser with size limit - only for methods with body
  expressInstance.use((req, res, next) => {
    if (methodsWithBody.includes(req.method)) {
      express.json({ limit: requestLimits.json })(req, res, next);
    } else {
      next();
    }
  });

  // Configure URL-encoded body parser with size limit - only for methods with body
  expressInstance.use((req, res, next) => {
    if (methodsWithBody.includes(req.method)) {
      express.urlencoded({ limit: requestLimits.urlencoded, extended: true })(
        req,
        res,
        next,
      );
    } else {
      next();
    }
  });
}

/**
 * Create Express error handler middleware for payload too large errors
 * @param logger Logger instance
 * @returns Express error handler middleware
 */
export function createPayloadTooLargeErrorHandler(
  logger: Logger,
): express.ErrorRequestHandler {
  return (
    err: Error & { type?: string; status?: number; statusCode?: number },
    req: express.Request,
    res: express.Response,
    next: express.NextFunction,
  ): void => {
    // Check if error is related to payload size limit
    const isPayloadTooLarge =
      err &&
      (err.name === 'PayloadTooLargeError' ||
        err.type === 'entity.too.large' ||
        err.type === 'request.entity.too.large' ||
        err.status === 413 ||
        err.statusCode === 413 ||
        (err.message &&
          (err.message.includes('too large') ||
            err.message.includes('request entity too large'))));

    if (isPayloadTooLarge) {
      logger.warn(
        `${req.method} ${req.url} - Payload too large from IP: ${req.ip}`,
      );

      // Prevent sending response if headers already sent
      if (!res.headersSent) {
        res.status(413).json({
          code: ResponseCode.PAYLOAD_TOO_LARGE,
          msg: 'Payload too large. Please reduce the size of your request.',
        });
      }
      return;
    }

    next(err);
  };
}

/**
 * Get payload size from request headers
 * @param request Express request object
 * @returns Payload size in bytes, or 0 if not available
 */
export function getPayloadSizeFromRequest(request: express.Request): number {
  const contentLength = request.headers['content-length'];
  return contentLength ? parseInt(contentLength, 10) : 0;
}

/**
 * Format bytes to human-readable string
 * @param bytes Number of bytes
 * @returns Formatted string (e.g., "5.00 MB")
 */
export function formatPayloadSizeMB(bytes: number): string {
  return (bytes / (1024 * 1024)).toFixed(2);
}
