import {
  Injectable,
  NestInterceptor,
  ExecutionContext,
  CallHandler,
  Logger,
} from '@nestjs/common';
import { Observable } from 'rxjs';
import { tap } from 'rxjs/operators';
import { Request, Response } from 'express';

@Injectable()
export class LoggingInterceptor implements NestInterceptor {
  private readonly logger = new Logger(LoggingInterceptor.name);

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const request = context.switchToHttp().getRequest<Request>();
    const { method, url, ip } = request;
    const userAgent = request.get('user-agent') || '';
    const startTime = Date.now();

    return next.handle().pipe(
      tap({
        next: () => {
          const response = context.switchToHttp().getResponse<Response>();
          const { statusCode } = response;
          const executionTime = Date.now() - startTime;

          this.logger.log(
            `RequestCompleted: ${method} ${url} - IP: ${ip} - User-Agent: ${userAgent} - Status: ${statusCode} - Execution Time: ${executionTime}ms`,
          );
        },
        error: (error: Error) => {
          const executionTime = Date.now() - startTime;
          this.logger.error(
            `RequestFailed: ${method} ${url} - IP: ${ip} - User-Agent: ${userAgent} - Error: ${error.message} - Execution Time: ${executionTime}ms`,
            error.stack,
          );
        },
      }),
    );
  }
}
