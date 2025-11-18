import {
  ExceptionFilter,
  Catch,
  ArgumentsHost,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { Request, Response } from 'express';
import { ThrottlerException } from '@nestjs/throttler';
import { mapHttpStatusToResponseCode } from '../constants/response-code.constant';
import { RateLimitService } from '../services/rate-limit.service';

@Catch()
export class HttpExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(HttpExceptionFilter.name);

  constructor(private readonly rateLimitService: RateLimitService) {}

  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();

    const status =
      exception instanceof HttpException
        ? exception.getStatus()
        : HttpStatus.INTERNAL_SERVER_ERROR;

    const message =
      exception instanceof HttpException
        ? exception.getResponse()
        : 'Internal server error';

    interface ErrorResponse {
      message?: string;
      msg?: string;
      error?: string;
    }

    // Map HTTP status to response code
    const code = mapHttpStatusToResponseCode(status);

    // Extract error message
    let errorMsg = 'An error occurred';
    if (typeof message === 'string') {
      errorMsg = message;
    } else if (
      typeof message === 'object' &&
      message !== null &&
      ('message' in message || 'msg' in message || 'error' in message)
    ) {
      const errorResponse = message as ErrorResponse;
      errorMsg =
        errorResponse.msg ||
        errorResponse.message ||
        errorResponse.error ||
        'An error occurred';
    }

    // Handle rate limit errors specifically
    if (exception instanceof ThrottlerException) {
      const errorResponse = {
        code: mapHttpStatusToResponseCode(HttpStatus.TOO_MANY_REQUESTS),
        msg: 'Rate limit exceeded. Please try again later.',
      };

      this.logger.warn(
        `${request.method} ${request.url} - Rate limit exceeded from IP: ${request.ip}`,
      );

      // Headers should already be set by the guard before throwing the exception
      // This is just a safety check to ensure headers are present
      if (!response.getHeader('X-RateLimit-Limit')) {
        this.rateLimitService.setRateLimitFallbackHeaders(response);
      }

      return response.status(HttpStatus.TOO_MANY_REQUESTS).json(errorResponse);
    }

    const errorResponse = {
      code,
      msg: errorMsg,
    };

    this.logger.error(
      `${request.method} ${request.url} - Status: ${status} - Code: ${code} - Error: ${errorMsg}`,
      exception instanceof Error ? exception.stack : undefined,
    );

    response.status(status).json(errorResponse);
  }
}
