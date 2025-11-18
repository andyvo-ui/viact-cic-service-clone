import { NestFactory } from '@nestjs/core';
import { ValidationPipe, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import helmet from 'helmet';
import * as express from 'express';
import { AppModule } from './app.module';
import { LoggingInterceptor } from './common/interceptors/logging.interceptor';
import { TransformInterceptor } from './common/interceptors/transform.interceptor';
import { setupSwagger } from './config/swagger.config';
import {
  configureBodyParserLimits,
  createPayloadTooLargeErrorHandler,
  type RequestLimitsConfig,
} from './common/utils/payload-limit.util';

async function bootstrap() {
  const logger = new Logger('Bootstrap');
  const app = await NestFactory.create(AppModule);
  const configService = app.get(ConfigService);

  // Security: Helmet - Set security HTTP headers
  const helmetConfig =
    configService.get<Record<string, unknown>>('security.helmet');
  app.use(helmet(helmetConfig));

  // Security: Trust proxy (for accurate IP detection behind proxy)
  // This enables Express to trust the X-Forwarded-* headers
  const httpAdapter = app.getHttpAdapter();
  const expressInstance = httpAdapter.getInstance() as express.Application;

  if ('set' in httpAdapter && typeof httpAdapter.set === 'function') {
    (httpAdapter as { set: (key: string, value: unknown) => void }).set(
      'trust proxy',
      true,
    );
  }

  // Security: Request size limit to prevent DoS attacks
  const requestLimits = configService.get<RequestLimitsConfig>(
    'security.requestLimits',
  );

  if (requestLimits) {
    // Configure body parser limits
    configureBodyParserLimits(expressInstance, requestLimits);

    // Express error handler for payload too large
    // Must be placed AFTER body parser middleware but BEFORE NestJS global pipes/interceptors
    expressInstance.use(createPayloadTooLargeErrorHandler(logger));
  }

  // Security: CORS Configuration
  const corsConfig =
    configService.get<Record<string, unknown>>('security.cors');
  app.enableCors(corsConfig);

  // Security: Enable validation with strict settings
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true, // Strip properties that don't have decorators
      forbidNonWhitelisted: true, // Throw error if non-whitelisted properties are sent
      transform: true, // Automatically transform payloads to DTO instances
      transformOptions: {
        enableImplicitConversion: true,
      },
      disableErrorMessages: process.env.NODE_ENV === 'production', // Hide error details in production
    }),
  );

  // Apply global interceptors
  app.useGlobalInterceptors(
    new LoggingInterceptor(),
    new TransformInterceptor(),
  );

  const port = (configService.get<string | number>('PORT') as number) || 8383;

  // Setup Swagger documentation (only in non-production environments)
  setupSwagger(app, port);

  await app.listen(port);

  logger.log(`Application is running on: http://localhost:${port}`);
  logger.log(`Environment: ${process.env.NODE_ENV || 'development'}`);
}
bootstrap().catch((error) => {
  console.error('Error starting application:', error);
  process.exit(1);
});
