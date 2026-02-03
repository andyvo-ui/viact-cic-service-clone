import {
  ExceptionFilter,
  Catch,
  ArgumentsHost,
  HttpException,
  HttpStatus,
  Logger,
  BadRequestException,
} from '@nestjs/common';
import { Request, Response } from 'express';
import { ThrottlerException } from '@nestjs/throttler';
import {
  mapHttpStatusToResponseCode,
  ResponseCode,
} from '../constants/response-code.constant';
import { RateLimitService } from '../services/rate-limit.service';
import { InvalidParamException } from '../exceptions/invalid-param.exception';
import { MissingParamException } from '../exceptions/missing-param.exception';

@Catch()
export class HttpExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(HttpExceptionFilter.name);

  constructor(private readonly rateLimitService: RateLimitService) {}

  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();

    const status: number =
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

    // Determine response code based on exception type (CIC spec: Appendix K, Page 197)
    let code: number;

    // Handle custom CIC exceptions first
    if (exception instanceof InvalidParamException) {
      code = ResponseCode.INVALID_PARAM; // 10001
    } else if (exception instanceof MissingParamException) {
      code = ResponseCode.MISSING_PARAMETERS; // 10002
    } else if (
      exception instanceof BadRequestException &&
      status === 400 // HttpStatus.BAD_REQUEST = 400
    ) {
      // Check if this is a ValidationPipe error (validation errors)
      // ValidationPipe throws BadRequestException with array of validation errors
      const messageObj = exception.getResponse();

      // Helper function to check if message indicates missing parameters
      const isMissingParamError = (msg: string | string[]): boolean => {
        const msgStr = Array.isArray(msg)
          ? msg.join(' ').toLowerCase()
          : msg.toLowerCase();
        // Check for explicit missing/required keywords
        if (
          msgStr.includes('missing') ||
          msgStr.includes('required') ||
          msgStr.includes('should not be empty') ||
          msgStr.includes('must not be empty')
        ) {
          return true;
        }
        // Check for ValidateIf scenario: when both siteId and cicSiteId are missing
        // ValidationPipe throws errors like "siteId must be a string" and "cicSiteId must be a number"
        // If both are present in the error messages, it's likely a missing params scenario
        if (Array.isArray(msg)) {
          const hasSiteId = msg.some((m) => m.toLowerCase().includes('siteid'));
          const hasCicSiteId = msg.some((m) =>
            m.toLowerCase().includes('cicsiteid'),
          );
          // If both siteId and cicSiteId validation errors exist, it's missing params
          if (hasSiteId && hasCicSiteId) {
            return true;
          }
        }
        return false;
      };

      if (
        typeof messageObj === 'object' &&
        messageObj !== null &&
        'message' in messageObj
      ) {
        const msg = messageObj.message;
        if (Array.isArray(msg)) {
          // ValidationPipe error with array of messages
          // Check if any message indicates missing parameters
          if (isMissingParamError(msg)) {
            code = ResponseCode.MISSING_PARAMETERS; // 10002
          } else {
            // Other validation errors (invalid format, out of range, etc.)
            code = ResponseCode.INVALID_PARAM; // 10001
          }
        } else if (typeof msg === 'string') {
          // Single message string
          if (isMissingParamError(msg)) {
            code = ResponseCode.MISSING_PARAMETERS; // 10002
          } else {
            code = ResponseCode.INVALID_PARAM; // 10001
          }
        } else {
          // Fallback: default to invalid param
          code = ResponseCode.INVALID_PARAM; // 10001
        }
      } else if (typeof messageObj === 'string') {
        // Direct string message
        if (isMissingParamError(messageObj)) {
          code = ResponseCode.MISSING_PARAMETERS; // 10002
        } else {
          code = ResponseCode.INVALID_PARAM; // 10001
        }
      } else {
        // Fallback: default to invalid param
        code = ResponseCode.INVALID_PARAM; // 10001
      }
    } else {
      // Map HTTP status to response code for other exceptions
      code = mapHttpStatusToResponseCode(status);
    }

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
      // For ValidationPipe errors, format the array of messages
      if (Array.isArray(errorResponse.message)) {
        errorMsg = errorResponse.message.join(', ');
      } else {
        errorMsg =
          errorResponse.msg ||
          errorResponse.message ||
          errorResponse.error ||
          'An error occurred';
      }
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
