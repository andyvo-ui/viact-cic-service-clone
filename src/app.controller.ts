import { Controller, Get, Post, Req, HttpCode } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse } from '@nestjs/swagger';
import type { Request } from 'express';
import { SkipThrottle } from './common/decorators/skip-throttle.decorator';
import { CustomThrottle } from './common/decorators/custom-throttle.decorator';
import { AppService } from './app.service';
import {
  getPayloadSizeFromRequest,
  formatPayloadSizeMB,
} from './common/utils/payload-limit.util';

@ApiTags('Application')
@Controller('api')
export class AppController {
  constructor(private readonly appService: AppService) {}

  @Get()
  @CustomThrottle({ limit: 50, ttl: 1 }) // 50 requests per 60 seconds
  @ApiOperation({ summary: 'Get hello message' })
  @ApiResponse({ status: 200, description: 'Returns hello message' })
  getHello(): string {
    return this.appService.getHello();
  }

  @Get('health')
  @SkipThrottle()
  @ApiOperation({ summary: 'Health check endpoint' })
  @ApiResponse({
    status: 200,
    description: 'Returns health status of the application',
    schema: {
      type: 'object',
      properties: {
        status: { type: 'string', example: 'ok' },
        timestamp: { type: 'string', example: '2024-01-13T00:00:00.000Z' },
        uptime: { type: 'number', example: 123.456 },
        environment: { type: 'string', example: 'development' },
      },
    },
  })
  healthCheck() {
    return {
      status: 'ok',
      timestamp: new Date().toISOString(),
      uptime: process.uptime(),
      environment: process.env.NODE_ENV || 'development',
    };
  }

  @Post('test-payload')
  @SkipThrottle()
  @HttpCode(200)
  @ApiOperation({ summary: 'Test payload size limit endpoint' })
  @ApiResponse({
    status: 200,
    description: 'Returns payload size information',
  })
  @ApiResponse({
    status: 413,
    description: 'Payload too large',
  })
  testPayload(@Req() request: Request) {
    const payloadSize = getPayloadSizeFromRequest(request);

    return {
      message: 'Payload received successfully',
      payloadSize,
      payloadSizeMB: formatPayloadSizeMB(payloadSize),
      timestamp: new Date().toISOString(),
    };
  }
}
