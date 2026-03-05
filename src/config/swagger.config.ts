import { INestApplication, Logger } from '@nestjs/common';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';

/**
 * Setup Swagger documentation for the application
 * Only enabled in non-production environments
 *
 * @param app NestJS application instance
 * @param port Optional port number for logging Swagger URL
 */
export function setupSwagger(app: INestApplication, port?: number): void {
  // Only enable Swagger in non-production environments
  if (process.env.NODE_ENV === 'production') {
    return;
  }

  const logger = new Logger('Swagger');

  const config = new DocumentBuilder()
    .setTitle('Viact CIC Supplier Provider Service API')
    .setDescription('API documentation for Viact CIC Service')
    .setVersion('1.0.0')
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

  // Exclude /api/v1.0.0 routes from Swagger docs (they remain callable; only omitted from api-docs)
  const excludedPathPrefix = '/api/v1.0.0';
  for (const path of Object.keys(document.paths)) {
    if (path.startsWith(excludedPathPrefix)) {
      delete document.paths[path];
    }
  }

  SwaggerModule.setup('api-docs', app, document, {
    swaggerOptions: {
      persistAuthorization: true,
    },
  });

  // Log Swagger documentation URL
  if (port) {
    logger.log(`Swagger documentation: http://localhost:${port}/api-docs`);
  } else {
    logger.log('Swagger documentation enabled at /api-docs');
  }
}
