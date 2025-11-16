import { NestFactory } from '@nestjs/core';
import { ValidationPipe, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';
import helmet from 'helmet';
import { AppModule } from './app.module';
import { LoggingInterceptor } from './common/interceptors/logging.interceptor';
import { TransformInterceptor } from './common/interceptors/transform.interceptor';
import { HttpExceptionFilter } from './common/filters/http-exception.filter';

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
  if ('set' in httpAdapter && typeof httpAdapter.set === 'function') {
    (httpAdapter as { set: (key: string, value: unknown) => void }).set(
      'trust proxy',
      true,
    );
    // Security: Request size limit to prevent DoS attacks
    const requestLimits = configService.get<{
      json: string;
      urlencoded: string;
    }>('security.requestLimits');
    if (requestLimits) {
      // Limit JSON payload
      (httpAdapter as { set: (key: string, value: unknown) => void }).set(
        'json limit',
        requestLimits.json,
      );
      // Limit URL-encoded payload
      (httpAdapter as { set: (key: string, value: unknown) => void }).set(
        'urlencoded limit',
        requestLimits.urlencoded,
      );
    }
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

  // Apply global filters
  app.useGlobalFilters(new HttpExceptionFilter());

  // Swagger configuration (only in non-production environments)
  if (process.env.NODE_ENV !== 'production') {
    const config = new DocumentBuilder()
      .setTitle('Viact CIC Service API')
      .setDescription('API documentation for Viact CIC Service')
      .setVersion('1.0.0')
      .addTag('Users', 'User management endpoints')
      .addTag('Application', 'Application endpoints')
      .addBearerAuth(
        {
          type: 'http',
          scheme: 'bearer',
          bearerFormat: 'JWT',
          name: 'JWT',
          description: 'Enter JWT token',
          in: 'header',
        },
        'JWT-auth',
      )
      .build();
    const document = SwaggerModule.createDocument(app, config);
    SwaggerModule.setup('api-docs', app, document, {
      swaggerOptions: {
        persistAuthorization: true,
      },
    });
  }

  const port = (configService.get<string | number>('PORT') as number) || 8383;
  await app.listen(port);

  logger.log(`Application is running on: http://localhost:${port}`);

  if (process.env.NODE_ENV !== 'production') {
    logger.log(`Swagger documentation: http://localhost:${port}/api-docs`);
  }
  logger.log(`Environment: ${process.env.NODE_ENV || 'development'}`);
}
bootstrap().catch((error) => {
  console.error('Error starting application:', error);
  process.exit(1);
});
