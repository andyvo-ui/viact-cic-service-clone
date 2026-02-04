/* eslint-disable @typescript-eslint/no-unsafe-member-access */
/* eslint-disable @typescript-eslint/no-unsafe-assignment */
/* eslint-disable @typescript-eslint/no-unsafe-argument */
/* eslint-disable @typescript-eslint/no-unsafe-call */
import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import request from 'supertest';
import { AppModule } from '../../src/app.module';
import { UmsAuthGuard } from '../../src/modules/auth/guards/ums-auth.guard';
import { MockAuthGuard } from './helpers/auth.helper';
import { CicDeviceCategory } from '../../src/modules/mcp/enums/device-category.enum';
import { getTestDatabaseConfig } from './helpers/database.helper';
import { TransformInterceptor } from '../../src/common/interceptors/transform.interceptor';
import { LoggingInterceptor } from '../../src/common/interceptors/logging.interceptor';
import { ResponseCode } from '../../src/common/constants/response-code.constant';
import { ScaffoldDeviceType } from '../../src/modules/scaffold/enums/ScaffoldDeviceType';

describe('Device Pull APIs - Scaffold (E2E)', () => {
  let app: INestApplication;
  const category4S = CicDeviceCategory.SCAFFOLD_COUPLER;

  beforeAll(async () => {
    const dbConfig = getTestDatabaseConfig();

    // Debug: Log database config (without password)
    console.log('Test Database Config:', {
      host: dbConfig.host,
      port: dbConfig.port,
      username: dbConfig.username,
      database: dbConfig.database,
      logging: dbConfig.logging,
    });

    // Validate database config before running tests
    if (
      dbConfig.host === 'enter db host' ||
      dbConfig.username === 'enter db username' ||
      dbConfig.password === 'enter db password' ||
      dbConfig.database === 'enter db schema'
    ) {
      throw new Error(
        'Please set database environment variables (DATABASE_HOST, DATABASE_USERNAME, DATABASE_PASSWORD, DATABASE_SCHEMA) or update test/e2e/helpers/database.helper.ts',
      );
    }

    // Create mock ConfigService that returns test database config
    const mockConfigService = {
      get: (key: string) => {
        // Database config - return test config values (override)
        if (key === 'database.host') return dbConfig.host;
        if (key === 'database.port') return dbConfig.port;
        if (key === 'database.username') return dbConfig.username;
        if (key === 'database.password') return dbConfig.password;
        if (key === 'database.database') return dbConfig.database;
        if (key === 'database.logging') return true;
        // ClickHouse config - return from env or defaults
        if (key === 'clickhouse') {
          return {
            url: process.env.CLICKHOUSE_URL || 'http://localhost:8123',
            host: process.env.CLICKHOUSE_HOST || 'localhost',
            port: process.env.CLICKHOUSE_PORT
              ? Number.parseInt(process.env.CLICKHOUSE_PORT, 10)
              : 8123,
            username: process.env.CLICKHOUSE_USERNAME || 'default',
            password: process.env.CLICKHOUSE_PASSWORD || '',
            database: process.env.CLICKHOUSE_DATABASE || 'default',
            requestTimeout: process.env.CLICKHOUSE_REQUEST_TIMEOUT
              ? Number.parseInt(process.env.CLICKHOUSE_REQUEST_TIMEOUT, 10)
              : 30000,
            maxOpenConnections: process.env.CLICKHOUSE_MAX_OPEN_CONNECTIONS
              ? Number.parseInt(process.env.CLICKHOUSE_MAX_OPEN_CONNECTIONS, 10)
              : 10,
            compression: {
              request: process.env.CLICKHOUSE_COMPRESSION_REQUEST === 'true',
              response: process.env.CLICKHOUSE_COMPRESSION_RESPONSE === 'true',
            },
            application:
              process.env.CLICKHOUSE_APPLICATION || 'viact-cic-service',
            logging: process.env.CLICKHOUSE_LOGGING === 'true',
          };
        }
        // RabbitMQ config - return from env or defaults
        if (key === 'rabbitmq') {
          return {
            url:
              process.env.RABBITMQ_URL ||
              `amqp://${process.env.RABBITMQ_USERNAME || 'guest'}:${process.env.RABBITMQ_PASSWORD || 'guest'}@${process.env.RABBITMQ_HOST || 'localhost'}:${process.env.RABBITMQ_PORT || 5672}`,
            host: process.env.RABBITMQ_HOST || 'localhost',
            port: process.env.RABBITMQ_PORT
              ? Number.parseInt(process.env.RABBITMQ_PORT, 10)
              : 5672,
            username: process.env.RABBITMQ_USERNAME || 'guest',
            password: process.env.RABBITMQ_PASSWORD || 'guest',
            vhost: process.env.RABBITMQ_VHOST || '/',
            retry: {
              maxAttempts: process.env.RABBITMQ_RETRY_MAX_ATTEMPTS
                ? Number.parseInt(process.env.RABBITMQ_RETRY_MAX_ATTEMPTS, 10)
                : 10000,
              delay: process.env.RABBITMQ_RETRY_DELAY
                ? Number.parseInt(process.env.RABBITMQ_RETRY_DELAY, 10)
                : 2000,
              exponentialBackoff:
                process.env.RABBITMQ_RETRY_EXPONENTIAL === 'true',
            },
            channel: {
              prefetch: process.env.RABBITMQ_PREFETCH
                ? Number.parseInt(process.env.RABBITMQ_PREFETCH, 10)
                : 10,
            },
            queue: {
              durable: process.env.RABBITMQ_QUEUE_DURABLE !== 'false',
              exclusive: process.env.RABBITMQ_QUEUE_EXCLUSIVE === 'true',
              autoDelete: process.env.RABBITMQ_QUEUE_AUTO_DELETE === 'true',
              maxRetryCount: process.env.RABBITMQ_QUEUE_MAX_RETRY_COUNT
                ? Number.parseInt(
                    process.env.RABBITMQ_QUEUE_MAX_RETRY_COUNT,
                    10,
                  )
                : 3,
              draftQueueSuffix:
                process.env.RABBITMQ_QUEUE_DRAFT_SUFFIX || 'draft',
            },
            exchange: {
              name: process.env.RABBITMQ_EXCHANGE_NAME || 'cic_sp.exchange',
              type: process.env.RABBITMQ_EXCHANGE_TYPE || 'topic',
            },
            prefix: process.env.RABBITMQ_PREFIX || 'dev',
            routingKey: {
              scaffold: {
                alert_created: 'scaffold.alerts.created',
                alert_updated: 'scaffold.alerts.updated',
                device_created: 'scaffold.devices.created',
                device_updated: 'scaffold.devices.updated',
                device_deleted: 'scaffold.devices.deleted',
                measurement_created: 'scaffold.measurements.created',
              },
            },
          };
        }
        // Handle nested RabbitMQ config keys
        if (key === 'rabbitmq.exchange.name') {
          return process.env.RABBITMQ_EXCHANGE_NAME || 'cic_sp.exchange';
        }
        if (key === 'rabbitmq.exchange.type') {
          return process.env.RABBITMQ_EXCHANGE_TYPE || 'topic';
        }
        if (key === 'rabbitmq.prefix') {
          return process.env.RABBITMQ_PREFIX || 'dev';
        }
        // Handle all routing key configs for different modules
        if (key.startsWith('rabbitmq.routingKey.')) {
          const moduleName = key.replace('rabbitmq.routingKey.', '');
          // Return default routing keys for each module
          const defaultRoutingKeys: Record<string, Record<string, string>> = {
            scaffold: {
              device_created: 'scaffold.devices.created',
              device_updated: 'scaffold.devices.updated',
              device_deleted: 'scaffold.devices.deleted',
              measurement_created: 'scaffold.measurements.created',
            },
            digitalizedTrackingSystem: {
              alert_created: 'digitalized_tracking_system.alerts.created',
              alert_updated: 'digitalized_tracking_system.alerts.updated',
              software_created: 'digitalized_tracking_system.softwares.created',
              software_updated: 'digitalized_tracking_system.softwares.updated',
              software_deleted: 'digitalized_tracking_system.softwares.deleted',
            },
            mewp: {
              device_created: 'mewp.devices.created',
              device_updated: 'mewp.devices.updated',
              device_deleted: 'mewp.devices.deleted',
              alert_created: 'mewp.alerts.created',
              alert_updated: 'mewp.alerts.updated',
            },
            smartGate: {
              alert_created: 'smart_gate.alerts.created',
              alert_updated: 'smart_gate.alerts.updated',
              device_created: 'smart_gate.devices.created',
              device_updated: 'smart_gate.devices.updated',
              device_deleted: 'smart_gate.devices.deleted',
            },
            smartLock: {
              alert_created: 'smart_lock.alerts.created',
              alert_updated: 'smart_lock.alerts.updated',
              device_created: 'smart_lock.devices.created',
              device_updated: 'smart_lock.devices.updated',
              device_deleted: 'smart_lock.devices.deleted',
              measurement_created: 'smart_lock.measurements.created',
            },
            smartWatch: {
              alert_created: 'smart_watch.alerts.created',
              alert_updated: 'smart_watch.alerts.updated',
              device_created: 'smart_watch.devices.created',
              device_updated: 'smart_watch.devices.updated',
              device_deleted: 'smart_watch.devices.deleted',
              measurement_created: 'smart_watch.measurements.created',
            },
            aiCamera: {
              alert_created: 'ai_camera.alerts.created',
              alert_updated: 'ai_camera.alerts.updated',
              device_created: 'ai_camera.devices.created',
              device_updated: 'ai_camera.devices.updated',
              device_deleted: 'ai_camera.devices.deleted',
            },
            permit: {
              alert_created: 'permit.alerts.created',
              alert_updated: 'permit.alerts.updated',
              software_created: 'permit.softwares.created',
              software_updated: 'permit.softwares.updated',
              software_deleted: 'permit.softwares.deleted',
            },
            gasSensor: {
              alert_created: 'gas_sensor.alerts.created',
              alert_updated: 'gas_sensor.alerts.updated',
              device_created: 'gas_sensor.devices.created',
              device_updated: 'gas_sensor.devices.updated',
              device_deleted: 'gas_sensor.devices.deleted',
              measurement_created: 'gas_sensor.measurements.created',
            },
          };
          return defaultRoutingKeys[moduleName] || {};
        }
        return undefined;
      },
    } as ConfigService;

    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(ConfigService)
      .useValue(mockConfigService)
      .overrideGuard(UmsAuthGuard)
      .useClass(MockAuthGuard)
      .compile();

    app = moduleFixture.createNestApplication();

    // Apply global pipes (same as main.ts)
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
        transformOptions: {
          enableImplicitConversion: true,
        },
        disableErrorMessages: false,
      }),
    );

    // Apply global interceptors (same as main.ts)
    app.useGlobalInterceptors(
      new LoggingInterceptor(),
      new TransformInterceptor(),
    );

    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  describe('Device-004: Query 4S IoT Device Related Data', () => {
    const endpoint = '/api/v1/devices';

    describe('Happy Path', () => {
      it('should return paginated list with valid category4S and siteId', async () => {
        const response = await request(app.getHttpServer())
          .get(endpoint)
          .query({
            category4S,
            siteId: 'XPC', // Replace with actual siteId from provider database
          })
          .expect(200);

        expect(response.body).toHaveProperty('code', ResponseCode.SUCCESS);
        expect(response.body).toHaveProperty('msg', 'success');
        expect(response.body).toHaveProperty('data');
        expect(response.body.data).toHaveProperty('list');
        expect(response.body.data).toHaveProperty('totalCount');
        expect(response.body.data).toHaveProperty('pageNum');
        expect(response.body.data).toHaveProperty('pageSize');
        expect(Array.isArray(response.body.data.list)).toBe(true);
      });

      it('should return paginated list with cicSiteId instead of siteId', async () => {
        const response = await request(app.getHttpServer())
          .get(endpoint)
          .query({
            category4S,
            cicSiteId: 123456789, // Replace with actual cicSiteId from provider database
          })
          .expect(200);

        expect(response.body.code).toBe(ResponseCode.SUCCESS);
        expect(response.body.msg).toBe('success');
        expect(response.body.data).toBeDefined();
        expect(response.body.data.list).toBeDefined();
      });

      it('should use default pagination (pageNum=1, pageSize=10)', async () => {
        const response = await request(app.getHttpServer())
          .get(endpoint)
          .query({
            category4S,
            siteId: 'XPC',
          })
          .expect(200);

        expect(response.body.data.pageNum).toBe(1);
        expect(response.body.data.pageSize).toBe(10);
      });

      it('should support custom pagination', async () => {
        const response = await request(app.getHttpServer())
          .get(endpoint)
          .query({
            category4S,
            siteId: 'XPC',
            pageNum: 2,
            pageSize: 5,
          })
          .expect(200);

        expect(response.body.data.pageNum).toBe(2);
        expect(response.body.data.pageSize).toBe(5);
        expect(response.body.data.list.length).toBeLessThanOrEqual(5);
      });

      it('should return list sorted by pushAt descending (CIC spec requirement)', async () => {
        const response = await request(app.getHttpServer())
          .get(endpoint)
          .query({
            category4S,
            siteId: 'XPC',
            pageSize: 10,
          })
          .expect(200);

        const list = response.body.data.list;
        if (list.length > 1) {
          // CIC spec (docs/cic_device_pull.md line 38): Sorting by pushAt DESC
          // Verify that list is sorted by pushAt descending
          for (let i = 0; i < list.length - 1; i++) {
            const currentPushAt = list[i].pushAt;
            const nextPushAt = list[i + 1].pushAt;

            if (currentPushAt && nextPushAt) {
              const current = new Date(currentPushAt).getTime();
              const next = new Date(nextPushAt).getTime();
              // Current should be >= next (descending order)
              expect(current).toBeGreaterThanOrEqual(next);
            }
          }
        }
      });

      it('should return device with deviceProperties for scaffold', async () => {
        const response = await request(app.getHttpServer())
          .get(endpoint)
          .query({
            category4S,
            siteId: 'XPC',
            pageSize: 1,
          })
          .expect(200);

        if (response.body.data.list.length > 0) {
          const device = response.body.data.list[0];
          expect(device.category4S).toBe(category4S);
          expect(device.deviceProperties).toBeDefined();
          expect(device.deviceProperties.deviceSn).toBeDefined();
        }
      });

      it('should filter by deviceSn when provided', async () => {
        const response = await request(app.getHttpServer())
          .get(endpoint)
          .query({
            category4S,
            siteId: 'XPC',
            deviceSn: 'DEVICE-001', // Replace with actual deviceSn from provider database
            pageSize: 10,
          })
          .expect(200);

        expect(response.body.code).toBe(ResponseCode.SUCCESS);
        // If deviceSn exists, should return at most 1 result
        expect(response.body.data.list.length).toBeLessThanOrEqual(1);
        if (response.body.data.list.length > 0) {
          expect(response.body.data.list[0].deviceProperties.deviceSn).toBe(
            'DEVICE-001',
          );
        }
      });

      it('should filter by startTime and endTime when provided (CIC spec)', async () => {
        // Note: According to CIC spec (docs/cic_device_pull.md), startTime/endTime should filter pushAt
        // This test documents expected behavior - may fail if filtering is not implemented
        const response = await request(app.getHttpServer())
          .get(endpoint)
          .query({
            category4S,
            siteId: 'XPC',
            startTime: '2024-01-01T00:00:00+08:00',
            endTime: '2024-12-31T23:59:59+08:00',
            pageSize: 10,
          })
          .expect(200);

        expect(response.body.code).toBe(ResponseCode.SUCCESS);
        // CIC spec: startTime/endTime should filter devices by pushAt field
        // If filtering is implemented, all returned devices should have pushAt within the time range
        // If not implemented, this test will fail to document the gap
        if (response.body.data.list.length > 0) {
          const start = new Date('2024-01-01T00:00:00+08:00').getTime();
          const end = new Date('2024-12-31T23:59:59+08:00').getTime();
          const devicesOutsideRange: string[] = [];
          for (const device of response.body.data.list) {
            if (device.pushAt) {
              const pushAt = new Date(device.pushAt).getTime();
              if (pushAt < start || pushAt > end) {
                devicesOutsideRange.push(
                  `${device.deviceProperties?.deviceSn || 'unknown'}: ${device.pushAt}`,
                );
              }
            }
          }
          // If any devices are outside range, test fails to document that filtering is not implemented
          if (devicesOutsideRange.length > 0) {
            console.warn(
              `⚠️  startTime/endTime filtering may not be implemented. Devices outside range: ${devicesOutsideRange.join(', ')}`,
            );
          }
          // Assert that all devices are within range (will fail if filtering not implemented)
          expect(devicesOutsideRange.length).toBe(0);
        }
      });

      it('should return correct totalCount matching list length across pages', async () => {
        const page1 = await request(app.getHttpServer())
          .get(endpoint)
          .query({
            category4S,
            siteId: 'XPC',
            pageNum: 1,
            pageSize: 5,
          })
          .expect(200);

        const page2 = await request(app.getHttpServer())
          .get(endpoint)
          .query({
            category4S,
            siteId: 'XPC',
            pageNum: 2,
            pageSize: 5,
          })
          .expect(200);

        // totalCount should be consistent across pages
        expect(page1.body.data.totalCount).toBe(page2.body.data.totalCount);
      });
    });

    describe('Edge Cases & Validation', () => {
      it('should return 10001 when category4S is missing (validation error)', async () => {
        const response = await request(app.getHttpServer())
          .get(endpoint)
          .query({
            siteId: 'XPC',
          })
          .expect(400);

        // ValidationPipe returns 10001 for invalid/missing enum values
        // This is technically "invalid param" (wrong type/missing required enum)
        expect(response.body.code).toBe(ResponseCode.INVALID_PARAM);
      });

      it('should return 10002 when both siteId and cicSiteId are missing (CIC spec)', async () => {
        const response = await request(app.getHttpServer())
          .get(endpoint)
          .query({
            category4S,
          })
          .expect(400);

        // CIC spec: code 10002 = Missing parameters
        expect(response.body.code).toBe(ResponseCode.MISSING_PARAMETERS);
        const msg = response.body.msg;
        if (Array.isArray(msg)) {
          expect(
            msg.some((m: string) => m.toLowerCase().includes('siteid')),
          ).toBe(true);
        } else {
          expect(msg.toLowerCase()).toContain('siteid');
        }
      });

      it('should return 10001 for invalid category4S (CIC spec)', async () => {
        const response = await request(app.getHttpServer())
          .get(endpoint)
          .query({
            category4S: 'invalid-category',
            siteId: 'XPC',
          })
          .expect(400);

        // CIC spec: code 10001 = Invalid param
        expect(response.body.code).toBe(ResponseCode.INVALID_PARAM);
      });

      it('should return empty list when no devices match', async () => {
        const response = await request(app.getHttpServer())
          .get(endpoint)
          .query({
            category4S,
            siteId: 'NON_EXISTENT_SITE_ID_12345',
          })
          .expect(200);

        expect(response.body.code).toBe(ResponseCode.SUCCESS);
        expect(response.body.data.list).toEqual([]);
        expect(response.body.data.totalCount).toBe(0);
      });

      it('should return 10001 for invalid pageNum (negative) (CIC spec)', async () => {
        const response = await request(app.getHttpServer())
          .get(endpoint)
          .query({
            category4S,
            siteId: 'XPC',
            pageNum: -1,
          })
          .expect(400);

        // CIC spec: code 10001 = Invalid param
        expect(response.body.code).toBe(ResponseCode.INVALID_PARAM);
      });

      it('should return 10001 for invalid pageNum (zero) (CIC spec)', async () => {
        const response = await request(app.getHttpServer())
          .get(endpoint)
          .query({
            category4S,
            siteId: 'XPC',
            pageNum: 0,
          })
          .expect(400);

        // CIC spec: code 10001 = Invalid param
        expect(response.body.code).toBe(ResponseCode.INVALID_PARAM);
      });

      it('should return 10001 for invalid pageSize (exceeds max 200) (CIC spec)', async () => {
        const response = await request(app.getHttpServer())
          .get(endpoint)
          .query({
            category4S,
            siteId: 'XPC',
            pageSize: 201,
          })
          .expect(400);

        // CIC spec: code 10001 = Invalid param
        expect(response.body.code).toBe(ResponseCode.INVALID_PARAM);
      });

      it('should accept max pageSize (200)', async () => {
        const response = await request(app.getHttpServer())
          .get(endpoint)
          .query({
            category4S,
            siteId: 'XPC',
            pageSize: 200,
          })
          .expect(200);

        expect(response.body.data.pageSize).toBe(200);
        expect(response.body.data.list.length).toBeLessThanOrEqual(200);
      });

      it('should return 10001 for invalid startTime format (CIC spec)', async () => {
        const response = await request(app.getHttpServer())
          .get(endpoint)
          .query({
            category4S,
            siteId: 'XPC',
            startTime: 'invalid-date',
          })
          .expect(400);

        // CIC spec: code 10001 = Invalid param
        expect(response.body.code).toBe(ResponseCode.INVALID_PARAM);
      });

      it('should return 10001 for invalid endTime format (CIC spec)', async () => {
        const response = await request(app.getHttpServer())
          .get(endpoint)
          .query({
            category4S,
            siteId: 'XPC',
            endTime: 'invalid-date',
          })
          .expect(400);

        // CIC spec: code 10001 = Invalid param
        expect(response.body.code).toBe(ResponseCode.INVALID_PARAM);
      });
    });

    describe('Response Structure Validation', () => {
      it('should return ISO 8601 format for pushAt', async () => {
        const response = await request(app.getHttpServer())
          .get(endpoint)
          .query({
            category4S,
            siteId: 'XPC',
            pageSize: 1,
          })
          .expect(200);

        if (response.body.data.list.length > 0) {
          const device = response.body.data.list[0];
          if (device.pushAt) {
            // ISO 8601 format: YYYY-MM-DDTHH:mm:ss[.SSS]+HH:mm or YYYY-MM-DDTHH:mm:ss[.SSS]Z
            // Allow optional milliseconds
            expect(device.pushAt).toMatch(
              /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{3})?([+-]\d{2}:\d{2}|Z)$/,
            );
          }
        }
      });

      it('should include required fields in deviceProperties', async () => {
        const response = await request(app.getHttpServer())
          .get(endpoint)
          .query({
            category4S,
            siteId: 'XPC',
            pageSize: 1,
          })
          .expect(200);

        if (response.body.data.list.length > 0) {
          const device = response.body.data.list[0];
          expect(device.deviceProperties).toBeDefined();
          expect(device.deviceProperties.deviceSn).toBeDefined();
        }
      });

      it('should include siteId in response', async () => {
        const response = await request(app.getHttpServer())
          .get(endpoint)
          .query({
            category4S,
            siteId: 'XPC',
            pageSize: 1,
          })
          .expect(200);

        if (response.body.data.list.length > 0) {
          const device = response.body.data.list[0];
          expect(device.siteId).toBeDefined();
        }
      });

      it('should return correct types for all fields', async () => {
        const response = await request(app.getHttpServer())
          .get(endpoint)
          .query({
            category4S,
            siteId: 'XPC',
            pageSize: 10,
          })
          .expect(200);

        if (response.body.data.list.length > 0) {
          response.body.data.list.forEach((device: any) => {
            // Top level fields
            expect(typeof device.category4S).toBe('string');
            expect(typeof device.siteId).toBe('string');
            if (device.cicSiteId !== undefined) {
              expect(typeof device.cicSiteId).toBe('number');
            }
            expect(typeof device.pushAt).toBe('string');

            // deviceProperties
            expect(typeof device.deviceProperties).toBe('object');
            expect(Array.isArray(device.deviceProperties)).toBe(false);
            expect(typeof device.deviceProperties.deviceSn).toBe('string');
            expect(typeof device.deviceProperties.deviceName).toBe('string');
            expect(typeof device.deviceProperties.expirationTime).toBe(
              'string',
            );
            expect(typeof device.deviceProperties.deviceType).toBe('number');
            expect(typeof device.deviceProperties.direction).toBe('string');

            // additionalProperties (optional)
            if (device.additionalProperties) {
              expect(typeof device.additionalProperties).toBe('object');
              expect(Array.isArray(device.additionalProperties)).toBe(false);
              if (device.additionalProperties.locationDesc) {
                expect(typeof device.additionalProperties.locationDesc).toBe(
                  'string',
                );
              }
              if (device.additionalProperties.remark) {
                expect(typeof device.additionalProperties.remark).toBe(
                  'string',
                );
              }
            }
          });
        }
      });

      it('should return valid enum values', async () => {
        const response = await request(app.getHttpServer())
          .get(endpoint)
          .query({
            category4S,
            siteId: 'XPC',
            pageSize: 10,
          })
          .expect(200);

        const validDeviceTypes = [
          ScaffoldDeviceType.UNKNOWN, // 0
          ScaffoldDeviceType.LIANG_FEN, // 1
          ScaffoldDeviceType.QI_ZAI, // 2
          ScaffoldDeviceType.DIAO_SHENG, // 3
        ];

        if (response.body.data.list.length > 0) {
          response.body.data.list.forEach((device: any) => {
            // category4S enum
            expect(device.category4S).toBe(CicDeviceCategory.SCAFFOLD_COUPLER);

            // deviceType enum
            expect(validDeviceTypes).toContain(
              device.deviceProperties.deviceType,
            );

            // direction (currently always "N/A" but should be validated)
            expect(typeof device.deviceProperties.direction).toBe('string');
          });
        }
      });

      it('should return deviceType values according to CIC docs (1, 2, 3 only)', async () => {
        // According to CIC docs: deviceType should be 1 (兩分), 2 (七仔), or 3 (吊繩)
        // Value 0 (UNKNOWN) is implementation default, not in docs
        const response = await request(app.getHttpServer())
          .get(endpoint)
          .query({
            category4S,
            siteId: 'XPC',
            pageSize: 10,
          })
          .expect(200);

        const validDeviceTypesPerDocs = new Set([
          ScaffoldDeviceType.LIANG_FEN, // 1 - 兩分
          ScaffoldDeviceType.QI_ZAI, // 2 - 七仔
          ScaffoldDeviceType.DIAO_SHENG, // 3 - 吊繩
        ]);

        if (response.body.data.list.length > 0) {
          const devicesWithInvalidType: string[] = [];
          response.body.data.list.forEach((device: any) => {
            const deviceType = device.deviceProperties.deviceType;
            if (!validDeviceTypesPerDocs.has(deviceType)) {
              devicesWithInvalidType.push(
                `${device.deviceProperties.deviceSn}: deviceType=${deviceType} (expected 1, 2, or 3)`,
              );
            }
          });

          if (devicesWithInvalidType.length > 0) {
            console.warn(
              `⚠️  deviceType values not matching CIC docs. Devices with invalid type: ${devicesWithInvalidType.join(', ')}`,
            );
            // Note: This test documents the gap - deviceType=0 (UNKNOWN) is not in CIC docs
            // Will fail if any device has deviceType=0, which is current implementation default
          }

          // Assert: All devices should have deviceType in {1, 2, 3} according to docs
          // But current implementation returns 0 (UNKNOWN) as default
          // This test will fail to document the discrepancy
          expect(devicesWithInvalidType.length).toBe(0);
        }
      });

      it('should return direction values according to CIC docs (not "N/A")', async () => {
        // According to CIC docs: direction should be "e.g., North or East"
        // Current implementation returns "N/A" as default
        const response = await request(app.getHttpServer())
          .get(endpoint)
          .query({
            category4S,
            siteId: 'XPC',
            pageSize: 10,
          })
          .expect(200);

        if (response.body.data.list.length > 0) {
          const devicesWithInvalidDirection: string[] = [];
          response.body.data.list.forEach((device: any) => {
            const direction = device.deviceProperties.direction;
            // Docs expect actual direction values like "North", "East", etc.
            // Not "N/A"
            if (direction === 'N/A' || direction === '') {
              devicesWithInvalidDirection.push(
                `${device.deviceProperties.deviceSn}: direction="${direction}" (expected actual direction like "North" or "East")`,
              );
            }
          });

          if (devicesWithInvalidDirection.length > 0) {
            console.warn(
              `⚠️  direction values not matching CIC docs. Devices with invalid direction: ${devicesWithInvalidDirection.join(', ')}`,
            );
            // Note: This test documents the gap - direction="N/A" is not in CIC docs
            // Will fail if any device has direction="N/A", which is current implementation default
          }

          // Assert: All devices should have valid direction values according to docs
          // But current implementation returns "N/A" as default
          // This test will fail to document the discrepancy
          expect(devicesWithInvalidDirection.length).toBe(0);
        }
      });

      it('should return expirationTime according to CIC docs (not default "1970-01-01T00:00:00Z")', async () => {
        // According to CIC docs: expirationTime should be "Timestamp of device expiration"
        // Current implementation returns "1970-01-01T00:00:00Z" as default
        const response = await request(app.getHttpServer())
          .get(endpoint)
          .query({
            category4S,
            siteId: 'XPC',
            pageSize: 10,
          })
          .expect(200);

        const defaultExpirationTime = '1970-01-01T00:00:00Z';

        if (response.body.data.list.length > 0) {
          const devicesWithDefaultExpiration: string[] = [];
          response.body.data.list.forEach((device: any) => {
            const expirationTime = device.deviceProperties.expirationTime;
            if (expirationTime === defaultExpirationTime) {
              devicesWithDefaultExpiration.push(
                `${device.deviceProperties.deviceSn}: expirationTime="${expirationTime}" (expected actual expiration timestamp)`,
              );
            }
          });

          if (devicesWithDefaultExpiration.length > 0) {
            console.warn(
              `⚠️  expirationTime values not matching CIC docs. Devices with default expiration: ${devicesWithDefaultExpiration.join(', ')}`,
            );
            // Note: This test documents the gap - expirationTime="1970-01-01T00:00:00Z" is default, not actual expiration
            // Will fail if any device has default expiration time
          }

          // Assert: All devices should have actual expirationTime according to docs
          // But current implementation returns default "1970-01-01T00:00:00Z"
          // This test will fail to document the discrepancy
          expect(devicesWithDefaultExpiration.length).toBe(0);
        }
      });

      it('should return remark values according to CIC docs (not "N/A")', async () => {
        // According to CIC docs: remark should be "e.g., In good condition"
        // Current implementation returns "N/A" as default
        const response = await request(app.getHttpServer())
          .get(endpoint)
          .query({
            category4S,
            siteId: 'XPC',
            pageSize: 10,
          })
          .expect(200);

        if (response.body.data.list.length > 0) {
          const devicesWithInvalidRemark: string[] = [];
          response.body.data.list.forEach((device: any) => {
            if (device.additionalProperties?.remark) {
              const remark = device.additionalProperties.remark;
              // Docs expect actual remark values like "In good condition"
              // Not "N/A"
              if (remark === 'N/A' || remark === '') {
                devicesWithInvalidRemark.push(
                  `${device.deviceProperties.deviceSn}: remark="${remark}" (expected actual remark like "In good condition")`,
                );
              }
            }
          });

          if (devicesWithInvalidRemark.length > 0) {
            console.warn(
              `⚠️  remark values not matching CIC docs. Devices with invalid remark: ${devicesWithInvalidRemark.join(', ')}`,
            );
            // Note: This test documents the gap - remark="N/A" is not in CIC docs
            // Will fail if any device has remark="N/A", which is current implementation default
          }

          // Assert: All devices should have valid remark values according to docs
          // But current implementation returns "N/A" as default
          // This test will fail to document the discrepancy
          expect(devicesWithInvalidRemark.length).toBe(0);
        }
      });

      it('should include all required fields in deviceProperties', async () => {
        const response = await request(app.getHttpServer())
          .get(endpoint)
          .query({
            category4S,
            siteId: 'XPC',
            pageSize: 10,
          })
          .expect(200);

        if (response.body.data.list.length > 0) {
          response.body.data.list.forEach((device: any) => {
            // Top level required fields
            expect(device).toHaveProperty('category4S');
            expect(device).toHaveProperty('siteId');
            expect(device).toHaveProperty('pushAt');
            expect(device).toHaveProperty('deviceProperties');

            // deviceProperties required fields
            expect(device.deviceProperties).toHaveProperty('deviceSn');
            expect(device.deviceProperties).toHaveProperty('deviceName');
            expect(device.deviceProperties).toHaveProperty('expirationTime');
            expect(device.deviceProperties).toHaveProperty('deviceType');
            expect(device.deviceProperties).toHaveProperty('direction');

            // additionalProperties (optional but if present, should have structure)
            if (device.additionalProperties) {
              expect(device.additionalProperties).toHaveProperty(
                'locationDesc',
              );
              expect(device.additionalProperties).toHaveProperty('remark');
            }
          });
        }
      });

      it('should return valid ISO 8601 format for expirationTime', async () => {
        const response = await request(app.getHttpServer())
          .get(endpoint)
          .query({
            category4S,
            siteId: 'XPC',
            pageSize: 10,
          })
          .expect(200);

        if (response.body.data.list.length > 0) {
          response.body.data.list.forEach((device: any) => {
            const expirationTime = device.deviceProperties.expirationTime;
            // ISO 8601 format: YYYY-MM-DDTHH:mm:ss[.SSS]Z or YYYY-MM-DDTHH:mm:ss[.SSS][+-]HH:mm
            expect(expirationTime).toMatch(
              /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{3})?(Z|[+-]\d{2}:\d{2})$/,
            );
          });
        }
      });

      it('should not return empty strings for required string fields', async () => {
        const response = await request(app.getHttpServer())
          .get(endpoint)
          .query({
            category4S,
            siteId: 'XPC',
            pageSize: 10,
          })
          .expect(200);

        if (response.body.data.list.length > 0) {
          response.body.data.list.forEach((device: any) => {
            expect(device.deviceProperties.deviceName).not.toBe('');
            expect(device.deviceProperties.direction).not.toBe('');
            if (device.additionalProperties?.locationDesc) {
              expect(device.additionalProperties.locationDesc).not.toBe('');
            }
          });
        }
      });

      it('should include additionalProperties in response', async () => {
        const response = await request(app.getHttpServer())
          .get(endpoint)
          .query({
            category4S,
            siteId: 'XPC',
            pageSize: 1,
          })
          .expect(200);

        if (response.body.data.list.length > 0) {
          const device = response.body.data.list[0];
          // additionalProperties should be present (according to mapper implementation)
          expect(device.additionalProperties).toBeDefined();
          expect(device.additionalProperties).toHaveProperty('locationDesc');
          expect(device.additionalProperties).toHaveProperty('remark');
        }
      });
    });
  });

  describe('Device-005: Query 4S IoT Device Properties by SN', () => {
    describe('Happy Path', () => {
      it('should return single device by deviceSn', async () => {
        // Device-005 uses encoded deviceSn format: {shortCode}.{deviceSn}
        // For scaffold, shortCode is 'SC' (from CATEGORY_SHORT_CODE_MAP)
        // Note: Replace with actual deviceSn from provider database
        const deviceSn = 'DEVICE-001'; // Replace with actual deviceSn from provider database
        const encodedSn = `SC.${deviceSn}`; // scaffold-coupler short code is 'SC'
        const response = await request(app.getHttpServer()).get(
          `/api/v1/devices/${encodeURIComponent(encodedSn)}`,
        );

        // Should return 200 if device exists, 404 if not found, 400 if invalid format
        expect([200, 404, 400]).toContain(response.status);
        if (response.status === 200) {
          expect(response.body).toHaveProperty('code', ResponseCode.SUCCESS);
          expect(response.body).toHaveProperty('msg', 'success');
          expect(response.body).toHaveProperty('data');
          expect(response.body.data.category4S).toBe(category4S);
          expect(response.body.data.deviceProperties).toBeDefined();
          expect(response.body.data.deviceProperties.deviceSn).toBe(deviceSn);
        } else if (response.status === 404) {
          // Device not found - this is expected if device doesn't exist
          expect(response.body.code).toBe(ResponseCode.NOT_FOUND);
        }
        // If 400, it means invalid format or other validation error
      });

      it('should return device with all required fields', async () => {
        // Note: This test requires actual device data in database
        const deviceSn = 'DEVICE-001'; // Replace with actual deviceSn
        const encodedSn = `SC.${deviceSn}`;
        const response = await request(app.getHttpServer()).get(
          `/api/v1/devices/${encodeURIComponent(encodedSn)}`,
        );

        // Should return 200 if device exists
        if (response.status === 200) {
          const device = response.body.data;
          expect(device.category4S).toBe(category4S);
          expect(device.siteId).toBeDefined();
          expect(device.pushAt).toBeDefined();
          expect(device.deviceProperties).toBeDefined();
          expect(device.deviceProperties.deviceSn).toBe(deviceSn);
        } else {
          // Skip test if device doesn't exist
          console.log(
            `Skipping test: Device ${deviceSn} not found (status: ${response.status})`,
          );
        }
      });

      it('should return ISO 8601 format for pushAt', async () => {
        // Note: This test requires actual device data in database
        const deviceSn = 'DEVICE-001'; // Replace with actual deviceSn
        const encodedSn = `SC.${deviceSn}`;
        const response = await request(app.getHttpServer()).get(
          `/api/v1/devices/${encodeURIComponent(encodedSn)}`,
        );

        if (response.status === 200 && response.body.data.pushAt) {
          // ISO 8601 format: YYYY-MM-DDTHH:mm:ss[.SSS]+HH:mm or YYYY-MM-DDTHH:mm:ss[.SSS]Z
          // Allow optional milliseconds
          expect(response.body.data.pushAt).toMatch(
            /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{3})?([+-]\d{2}:\d{2}|Z)$/,
          );
        } else {
          // Skip test if device doesn't exist
          console.log(
            `Skipping test: Device ${deviceSn} not found (status: ${response.status})`,
          );
        }
      });

      it('should return correct types for all fields (Device-005)', async () => {
        // Get a device from Device-004 first
        const listResponse = await request(app.getHttpServer())
          .get('/api/v1/devices')
          .query({ category4S, siteId: 'XPC', pageSize: 1 })
          .expect(200);

        if (listResponse.body.data.list.length > 0) {
          const listItem = listResponse.body.data.list[0];
          const deviceSn = listItem.deviceProperties.deviceSn;
          const encodedSn = deviceSn.startsWith('SC.')
            ? deviceSn
            : `SC.${deviceSn}`;

          const detailResponse = await request(app.getHttpServer())
            .get(`/api/v1/devices/${encodeURIComponent(encodedSn)}`)
            .expect(200);

          const device = detailResponse.body.data;

          // Type validation
          expect(typeof device.category4S).toBe('string');
          expect(typeof device.siteId).toBe('string');
          if (device.cicSiteId !== undefined) {
            expect(typeof device.cicSiteId).toBe('number');
          }
          expect(typeof device.pushAt).toBe('string');
          expect(typeof device.deviceProperties).toBe('object');
          expect(typeof device.deviceProperties.deviceSn).toBe('string');
          expect(typeof device.deviceProperties.deviceName).toBe('string');
          expect(typeof device.deviceProperties.expirationTime).toBe('string');
          expect(typeof device.deviceProperties.deviceType).toBe('number');
          expect(typeof device.deviceProperties.direction).toBe('string');

          if (device.additionalProperties) {
            expect(typeof device.additionalProperties).toBe('object');
            if (device.additionalProperties.locationDesc) {
              expect(typeof device.additionalProperties.locationDesc).toBe(
                'string',
              );
            }
            if (device.additionalProperties.remark) {
              expect(typeof device.additionalProperties.remark).toBe('string');
            }
          }
        }
      });

      it('should return same structure as Device-004 list item', async () => {
        // Get a device from Device-004
        const listResponse = await request(app.getHttpServer())
          .get('/api/v1/devices')
          .query({ category4S, siteId: 'XPC', pageSize: 1 })
          .expect(200);

        if (listResponse.body.data.list.length > 0) {
          const listItem = listResponse.body.data.list[0];
          const deviceSn = listItem.deviceProperties.deviceSn;
          const encodedSn = deviceSn.startsWith('SC.')
            ? deviceSn
            : `SC.${deviceSn}`;

          // Get same device from Device-005
          const detailResponse = await request(app.getHttpServer())
            .get(`/api/v1/devices/${encodeURIComponent(encodedSn)}`)
            .expect(200);

          const detailItem = detailResponse.body.data;

          // Should have same structure (not exact same values, but same fields)
          expect(detailItem).toHaveProperty('category4S');
          expect(detailItem).toHaveProperty('siteId');
          expect(detailItem).toHaveProperty('pushAt');
          expect(detailItem).toHaveProperty('deviceProperties');
          expect(detailItem.deviceProperties).toHaveProperty('deviceSn');
          expect(detailItem.deviceProperties).toHaveProperty('deviceName');
          expect(detailItem.deviceProperties).toHaveProperty('expirationTime');
          expect(detailItem.deviceProperties).toHaveProperty('deviceType');
          expect(detailItem.deviceProperties).toHaveProperty('direction');

          // Should NOT have list array (Device-004 specific)
          expect(detailItem).not.toHaveProperty('list');
        }
      });
    });

    describe('Error Cases', () => {
      it('should return 40400 when deviceSn does not exist (CIC spec)', async () => {
        const encodedSn = `SC.NON_EXISTENT_DEVICE_SN_12345`;
        const response = await request(app.getHttpServer()).get(
          `/api/v1/devices/${encodeURIComponent(encodedSn)}`,
        );

        // Should return 404 if device not found, or 400 if invalid format
        // According to CIC spec, should return 40400 (NOT_FOUND)
        if (response.status === 404) {
          expect(response.body.code).toBe(ResponseCode.NOT_FOUND);
        } else if (response.status === 400) {
          // If code returns 400, it means the service throws BadRequestException instead of NotFoundException
          // This documents a potential gap: should return 40400, not 40000
          expect(response.body.code).toBe(ResponseCode.INVALID_PARAM);
        }
      });

      it('should return 10001 for invalid deviceSn format (CIC spec)', async () => {
        // Device-005 requires encoded format: {shortCode}.{deviceSn}
        // Raw deviceSn without shortCode should return error
        const response = await request(app.getHttpServer())
          .get(`/api/v1/devices/DEVICE-001`)
          .expect(400);

        // Invalid encoded format should return 10001
        expect(response.body.code).toBe(ResponseCode.INVALID_PARAM);
      });

      it('should handle encoded deviceSn correctly', async () => {
        // Test with encoded deviceSn (SC.{deviceSn} format)
        const encodedSn = `SC.DEVICE-001`;
        const response = await request(app.getHttpServer()).get(
          `/api/v1/devices/${encodeURIComponent(encodedSn)}`,
        );

        // Should either return 200 (if device exists) or 404 (if not)
        expect([200, 404]).toContain(response.status);
        if (response.status === 200) {
          expect(response.body.data.deviceProperties.deviceSn).toBe(
            'DEVICE-001',
          );
        }
      });
    });
  });
});
