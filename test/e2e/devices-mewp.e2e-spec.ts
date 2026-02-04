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

describe('Device Pull APIs - MEWP (E2E)', () => {
  let app: INestApplication;
  const category4S = CicDeviceCategory.MEWP;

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
              digitalizedTrackingSystem: {
                alert_created: 'digitalized_tracking_system.alerts.created',
                alert_updated: 'digitalized_tracking_system.alerts.updated',
                software_created:
                  'digitalized_tracking_system.softwares.created',
                software_updated:
                  'digitalized_tracking_system.softwares.updated',
                software_deleted:
                  'digitalized_tracking_system.softwares.deleted',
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
        // For other configs, return undefined to use defaults from .env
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
          // CIC spec: Sorting by pushAt DESC
          // Verify that list is sorted by pushAt descending
          for (let i = 0; i < list.length - 1; i++) {
            const currentPushAt = list[i].pushAt;
            const nextPushAt = list[i + 1].pushAt;
            expect(new Date(currentPushAt).getTime()).toBeGreaterThanOrEqual(
              new Date(nextPushAt).getTime(),
            );
          }
        }
      });

      it('should return devices with deviceProperties for MEWP', async () => {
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
          expect(device).toHaveProperty('category4S', category4S);
          expect(device).toHaveProperty('deviceProperties');
          expect(device.deviceProperties).toHaveProperty('deviceSn');
          expect(device.deviceProperties).toHaveProperty('deviceName');
        }
      });

      it('should return correct totalCount matching list length across pages', async () => {
        const page1Response = await request(app.getHttpServer())
          .get(endpoint)
          .query({
            category4S,
            siteId: 'XPC',
            pageNum: 1,
            pageSize: 5,
          })
          .expect(200);

        const page2Response = await request(app.getHttpServer())
          .get(endpoint)
          .query({
            category4S,
            siteId: 'XPC',
            pageNum: 2,
            pageSize: 5,
          })
          .expect(200);

        const totalCount = page1Response.body.data.totalCount;
        const page1Count = page1Response.body.data.list.length;
        const page2Count = page2Response.body.data.list.length;

        // Total count should be consistent
        expect(page2Response.body.data.totalCount).toBe(totalCount);

        // If there are more items, page2 should have items
        if (totalCount > 5) {
          expect(page2Count).toBeGreaterThan(0);
        }

        // Combined count should not exceed totalCount
        expect(page1Count + page2Count).toBeLessThanOrEqual(totalCount);
      });
    });

    describe('Error Handling', () => {
      it('should return 10002 when both siteId and cicSiteId are missing (CIC spec)', async () => {
        const response = await request(app.getHttpServer())
          .get(endpoint)
          .query({
            category4S,
          })
          .expect(400);

        expect(response.body.code).toBe(ResponseCode.MISSING_PARAMETERS);
        const msg = response.body.msg;
        // ValidationPipe may return array or string, check for siteId in message
        if (Array.isArray(msg)) {
          expect(
            msg.some((m: string) => m.toLowerCase().includes('siteid')),
          ).toBe(true);
        } else {
          expect(msg.toLowerCase()).toContain('siteid');
        }
      });

      it('should return empty list when no devices match', async () => {
        const response = await request(app.getHttpServer())
          .get(endpoint)
          .query({
            category4S,
            siteId: 'NON_EXISTENT_SITE',
          })
          .expect(200);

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

        expect(response.body.code).toBe(ResponseCode.INVALID_PARAM);
      });

      it('should filter by deviceSn when provided', async () => {
        // First, get a deviceSn from the list
        const listResponse = await request(app.getHttpServer())
          .get(endpoint)
          .query({
            category4S,
            siteId: 'XPC',
            pageSize: 1,
          })
          .expect(200);

        if (listResponse.body.data.list.length > 0) {
          const deviceSn =
            listResponse.body.data.list[0].deviceProperties.deviceSn;

          const filteredResponse = await request(app.getHttpServer())
            .get(endpoint)
            .query({
              category4S,
              siteId: 'XPC',
              deviceSn,
            })
            .expect(200);

          expect(filteredResponse.body.data.list.length).toBeGreaterThan(0);
          filteredResponse.body.data.list.forEach((device: any) => {
            expect(device.deviceProperties.deviceSn).toBe(deviceSn);
          });
        }
      });

      it('should filter by startTime and endTime when provided (CIC spec)', async () => {
        const startTime = '2025-01-01T00:00:00+08:00';
        const endTime = '2025-12-31T23:59:59+08:00';

        const response = await request(app.getHttpServer())
          .get(endpoint)
          .query({
            category4S,
            siteId: 'XPC',
            startTime,
            endTime,
            pageSize: 10,
          })
          .expect(200);

        // Verify that all returned devices have pushAt within the time range
        response.body.data.list.forEach((device: any) => {
          const pushAt = new Date(device.pushAt);
          const start = new Date(startTime);
          const end = new Date(endTime);
          expect(pushAt.getTime()).toBeGreaterThanOrEqual(start.getTime());
          expect(pushAt.getTime()).toBeLessThanOrEqual(end.getTime());
        });
      });
    });

    describe('Response Structure Validation', () => {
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

            // additionalProperties (if present)
            if (device.additionalProperties !== undefined) {
              expect(typeof device.additionalProperties).toBe('object');
              if (device.additionalProperties.remark !== undefined) {
                expect(typeof device.additionalProperties.remark).toBe(
                  'string',
                );
              }
            }
          });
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
          });
        }
      });

      it('should return category4S as "mewp" (according to CIC docs)', async () => {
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
            // MEWP uses "mewp" category according to CIC docs
            expect(device.category4S).toBe(CicDeviceCategory.MEWP);
          });
        }
      });

      it('should return ISO 8601 format for pushAt', async () => {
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
            const pushAt = device.pushAt;
            // ISO 8601 format: YYYY-MM-DDTHH:mm:ss[.SSS]Z or YYYY-MM-DDTHH:mm:ss[.SSS][+-]HH:mm
            expect(pushAt).toMatch(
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
            const props = device.deviceProperties;
            expect(props.deviceSn).not.toBe('');
            expect(props.deviceName).not.toBe('');
            // deviceName defaults to "N/A" if empty, so it should never be empty string
          });
        }
      });

      it('should return additionalProperties with remark field (if available)', async () => {
        // According to code: additionalProperties contains remark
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
            // additionalProperties should be present
            expect(device).toHaveProperty('additionalProperties');
            expect(typeof device.additionalProperties).toBe('object');
            // remark is always present (defaults to "N/A" if not available)
            expect(device.additionalProperties).toHaveProperty('remark');
            expect(typeof device.additionalProperties.remark).toBe('string');
          });
        }
      });
    });
  });

  describe('Device-005: Query device properties by deviceSn', () => {
    describe('Happy Path', () => {
      it('should return single device by deviceSn', async () => {
        // First, get a deviceSn from Device-004
        const listResponse = await request(app.getHttpServer())
          .get('/api/v1/devices')
          .query({
            category4S,
            siteId: 'XPC',
            pageSize: 1,
          })
          .expect(200);

        if (listResponse.body.data.list.length > 0) {
          const deviceSn =
            listResponse.body.data.list[0].deviceProperties.deviceSn;

          const response = await request(app.getHttpServer())
            .get(`/api/v1/devices/${deviceSn}`)
            .expect(200);

          expect(response.body.code).toBe(ResponseCode.SUCCESS);
          expect(response.body.msg).toBe('success');
          expect(response.body.data).toBeDefined();
          expect(response.body.data.deviceProperties.deviceSn).toBe(deviceSn);
        }
      });

      it('should return device with all required fields', async () => {
        const listResponse = await request(app.getHttpServer())
          .get('/api/v1/devices')
          .query({
            category4S,
            siteId: 'XPC',
            pageSize: 1,
          })
          .expect(200);

        if (listResponse.body.data.list.length > 0) {
          const deviceSn =
            listResponse.body.data.list[0].deviceProperties.deviceSn;

          const response = await request(app.getHttpServer())
            .get(`/api/v1/devices/${deviceSn}`)
            .expect(200);

          const device = response.body.data;
          expect(device).toHaveProperty('category4S');
          expect(device).toHaveProperty('siteId');
          expect(device).toHaveProperty('pushAt');
          expect(device).toHaveProperty('deviceProperties');
          expect(device.deviceProperties).toHaveProperty('deviceSn');
          expect(device.deviceProperties).toHaveProperty('deviceName');
          expect(device).toHaveProperty('additionalProperties');
        }
      });

      it('should return same data structure as Device-004 list item', async () => {
        const listResponse = await request(app.getHttpServer())
          .get('/api/v1/devices')
          .query({
            category4S,
            siteId: 'XPC',
            pageSize: 1,
          })
          .expect(200);

        if (listResponse.body.data.list.length > 0) {
          const listItem = listResponse.body.data.list[0];
          const deviceSn = listItem.deviceProperties.deviceSn;

          const detailResponse = await request(app.getHttpServer())
            .get(`/api/v1/devices/${deviceSn}`)
            .expect(200);

          const detailItem = detailResponse.body.data;

          // Should have same structure (not exact same values, but same fields)
          expect(detailItem).toHaveProperty('category4S');
          expect(detailItem).toHaveProperty('siteId');
          expect(detailItem).toHaveProperty('pushAt');
          expect(detailItem).toHaveProperty('deviceProperties');
          expect(detailItem.deviceProperties).toHaveProperty('deviceSn');
          expect(detailItem.deviceProperties).toHaveProperty('deviceName');
          expect(detailItem).toHaveProperty('additionalProperties');

          // Should NOT have list array (Device-004 specific)
          expect(detailItem).not.toHaveProperty('list');
        }
      });
    });

    describe('Error Handling', () => {
      it('should return 404 when deviceSn does not exist (CIC spec)', async () => {
        // Use a properly encoded deviceSn format to avoid decodeDeviceSn validation error
        // Format: "shortCode.deviceSn" where shortCode is MEWP's short code
        // According to device-category-short.enum.ts, MEWP short code is "MW"
        // If deviceSn is not encoded, decodeDeviceSn will throw BadRequestException
        // So we use a valid encoded format but non-existent device
        const encodedDeviceSn = 'MW.NON_EXISTENT_DEVICE_ID';
        const response = await request(app.getHttpServer())
          .get(`/api/v1/devices/${encodedDeviceSn}`)
          .expect(404);

        // CIC spec: Not found → 40400
        expect(response.body.code).toBe(ResponseCode.NOT_FOUND);
      });
    });

    describe('Response Structure Validation', () => {
      it('should return ISO 8601 format for timestamps', async () => {
        const listResponse = await request(app.getHttpServer())
          .get('/api/v1/devices')
          .query({
            category4S,
            siteId: 'XPC',
            pageSize: 1,
          })
          .expect(200);

        if (listResponse.body.data.list.length > 0) {
          const deviceSn =
            listResponse.body.data.list[0].deviceProperties.deviceSn;

          const response = await request(app.getHttpServer())
            .get(`/api/v1/devices/${deviceSn}`)
            .expect(200);

          const device = response.body.data;
          const pushAt = device.pushAt;
          if (pushAt) {
            expect(pushAt).toMatch(
              /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{3})?(Z|[+-]\d{2}:\d{2})$/,
            );
          }
        }
      });

      it('should return correct types for all fields (Device-005)', async () => {
        const listResponse = await request(app.getHttpServer())
          .get('/api/v1/devices')
          .query({
            category4S,
            siteId: 'XPC',
            pageSize: 1,
          })
          .expect(200);

        if (listResponse.body.data.list.length > 0) {
          const deviceSn =
            listResponse.body.data.list[0].deviceProperties.deviceSn;

          const response = await request(app.getHttpServer())
            .get(`/api/v1/devices/${deviceSn}`)
            .expect(200);

          const device = response.body.data;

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
          expect(typeof device.additionalProperties).toBe('object');
          if (device.additionalProperties.remark !== undefined) {
            expect(typeof device.additionalProperties.remark).toBe('string');
          }
        }
      });
    });
  });
});
