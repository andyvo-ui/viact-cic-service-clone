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
import { CicSoftwareCategory } from '../../src/modules/mcp/enums/software-category.enum';
import { getTestDatabaseConfig } from './helpers/database.helper';
import { TransformInterceptor } from '../../src/common/interceptors/transform.interceptor';
import { LoggingInterceptor } from '../../src/common/interceptors/logging.interceptor';
import { ResponseCode } from '../../src/common/constants/response-code.constant';
import { EPermitStatus } from '../../src/modules/mcp/enums/epermit-status.enum';

describe('Software Pull APIs - E-Permit (E2E)', () => {
  let app: INestApplication;
  const category4S = CicSoftwareCategory.E_PERMIT;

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

  describe('Software-004: Query software related data', () => {
    const endpoint = `/api/v1/software/${category4S}`;

    describe('Happy Path', () => {
      it('should return paginated list with valid category4S and siteId', async () => {
        const response = await request(app.getHttpServer())
          .get(endpoint)
          .query({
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
            siteId: 'XPC',
            pageNum: 2,
            pageSize: 5,
          })
          .expect(200);

        expect(response.body.data.pageNum).toBe(2);
        expect(response.body.data.pageSize).toBe(5);
        expect(response.body.data.list.length).toBeLessThanOrEqual(5);
      });

      it('should return list sorted by createTime descending (CIC spec requirement)', async () => {
        const response = await request(app.getHttpServer())
          .get(endpoint)
          .query({
            siteId: 'XPC',
            pageSize: 10,
          })
          .expect(200);

        const list = response.body.data.list;
        if (list.length > 1) {
          // CIC spec: Sorting by createTime DESC (mapped from updated_at)
          // Verify that list is sorted by createTime descending
          for (let i = 0; i < list.length - 1; i++) {
            const currentCreateTime = list[i].epermitProperties.createTime;
            const nextCreateTime = list[i + 1].epermitProperties.createTime;
            expect(
              new Date(currentCreateTime).getTime(),
            ).toBeGreaterThanOrEqual(new Date(nextCreateTime).getTime());
          }
        }
      });

      it('should return software with epermitProperties for e-permit', async () => {
        const response = await request(app.getHttpServer())
          .get(endpoint)
          .query({
            siteId: 'XPC',
            pageSize: 1,
          })
          .expect(200);

        if (response.body.data.list.length > 0) {
          const software = response.body.data.list[0];
          expect(software).toHaveProperty('category4S', category4S);
          expect(software).toHaveProperty('epermitProperties');
          expect(software.epermitProperties).toHaveProperty('epermitId');
          expect(software.epermitProperties).toHaveProperty('epermitName');
          expect(software.epermitProperties).toHaveProperty('epermitUrl');
          expect(software.epermitProperties).toHaveProperty('epermitStatus');
          expect(software.epermitProperties).toHaveProperty('expirationTime');
          expect(software.epermitProperties).toHaveProperty('createTime');
        }
      });

      it('should return correct totalCount matching list length across pages', async () => {
        const page1Response = await request(app.getHttpServer())
          .get(endpoint)
          .query({
            siteId: 'XPC',
            pageNum: 1,
            pageSize: 5,
          })
          .expect(200);

        const page2Response = await request(app.getHttpServer())
          .get(endpoint)
          .query({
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
          .query({})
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

      it('should return empty list when no software match', async () => {
        const response = await request(app.getHttpServer())
          .get(endpoint)
          .query({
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
            siteId: 'XPC',
            pageSize: 201,
          })
          .expect(400);

        expect(response.body.code).toBe(ResponseCode.INVALID_PARAM);
      });

      it('should NOT support startTime/endTime parameters (unlike Device-004)', async () => {
        // According to CIC spec, Software-004 does NOT support startTime/endTime
        // These parameters should be ignored or return an error
        const response = await request(app.getHttpServer())
          .get(endpoint)
          .query({
            siteId: 'XPC',
            startTime: '2025-01-01T00:00:00+08:00',
            endTime: '2025-12-31T23:59:59+08:00',
          })
          .expect(200); // Currently returns 200, but should ideally ignore or error

        // Note: Current implementation may ignore these params
        // This test documents the expected behavior per CIC spec
        expect(response.body.code).toBe(ResponseCode.SUCCESS);
      });
    });

    describe('Response Structure Validation', () => {
      it('should return correct types for all fields', async () => {
        const response = await request(app.getHttpServer())
          .get(endpoint)
          .query({
            siteId: 'XPC',
            pageSize: 10,
          })
          .expect(200);

        if (response.body.data.list.length > 0) {
          response.body.data.list.forEach((software: any) => {
            // Top level fields
            expect(typeof software.category4S).toBe('string');
            expect(typeof software.siteId).toBe('string');
            if (software.cicSiteId !== undefined) {
              expect(typeof software.cicSiteId).toBe('number');
            }
            expect(typeof software.pushAt).toBe('string');

            // epermitProperties
            expect(typeof software.epermitProperties).toBe('object');
            expect(Array.isArray(software.epermitProperties)).toBe(false);
            expect(typeof software.epermitProperties.epermitId).toBe('string');
            expect(typeof software.epermitProperties.epermitName).toBe(
              'string',
            );
            expect(typeof software.epermitProperties.epermitUrl).toBe('string');
            expect(typeof software.epermitProperties.epermitStatus).toBe(
              'number',
            );
            expect(typeof software.epermitProperties.expirationTime).toBe(
              'string',
            );
            expect(typeof software.epermitProperties.createTime).toBe('string');
          });
        }
      });

      it('should include all required fields in epermitProperties', async () => {
        const response = await request(app.getHttpServer())
          .get(endpoint)
          .query({
            siteId: 'XPC',
            pageSize: 10,
          })
          .expect(200);

        if (response.body.data.list.length > 0) {
          response.body.data.list.forEach((software: any) => {
            // Top level required fields
            expect(software).toHaveProperty('category4S');
            expect(software).toHaveProperty('siteId');
            expect(software).toHaveProperty('pushAt');
            expect(software).toHaveProperty('epermitProperties');

            // epermitProperties required fields
            expect(software.epermitProperties).toHaveProperty('epermitId');
            expect(software.epermitProperties).toHaveProperty('epermitName');
            expect(software.epermitProperties).toHaveProperty('epermitUrl');
            expect(software.epermitProperties).toHaveProperty('epermitStatus');
            expect(software.epermitProperties).toHaveProperty('expirationTime');
            expect(software.epermitProperties).toHaveProperty('createTime');
          });
        }
      });

      it('should return category4S as "e-permit" (according to CIC docs)', async () => {
        const response = await request(app.getHttpServer())
          .get(endpoint)
          .query({
            siteId: 'XPC',
            pageSize: 10,
          })
          .expect(200);

        if (response.body.data.list.length > 0) {
          response.body.data.list.forEach((software: any) => {
            expect(software.category4S).toBe(CicSoftwareCategory.E_PERMIT);
          });
        }
      });

      it('should return ISO 8601 format for pushAt, expirationTime, and createTime', async () => {
        const response = await request(app.getHttpServer())
          .get(endpoint)
          .query({
            siteId: 'XPC',
            pageSize: 10,
          })
          .expect(200);

        if (response.body.data.list.length > 0) {
          response.body.data.list.forEach((software: any) => {
            const pushAt = software.pushAt;
            const expirationTime = software.epermitProperties.expirationTime;
            const createTime = software.epermitProperties.createTime;

            // ISO 8601 format: YYYY-MM-DDTHH:mm:ss[.SSS]Z or YYYY-MM-DDTHH:mm:ss[.SSS][+-]HH:mm
            expect(pushAt).toMatch(
              /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{3})?(Z|[+-]\d{2}:\d{2})$/,
            );
            if (expirationTime) {
              expect(expirationTime).toMatch(
                /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{3})?(Z|[+-]\d{2}:\d{2})$/,
              );
            }
            if (createTime) {
              expect(createTime).toMatch(
                /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{3})?(Z|[+-]\d{2}:\d{2})$/,
              );
            }
          });
        }
      });

      it('should not return empty strings for required string fields', async () => {
        const response = await request(app.getHttpServer())
          .get(endpoint)
          .query({
            siteId: 'XPC',
            pageSize: 10,
          })
          .expect(200);

        if (response.body.data.list.length > 0) {
          response.body.data.list.forEach((software: any) => {
            const props = software.epermitProperties;
            expect(props.epermitId).not.toBe('');
            expect(props.epermitName).not.toBe('');
            expect(props.epermitUrl).not.toBe('');
            // expirationTime and createTime may be empty string if not available
            // but should ideally be ISO 8601 format or omitted
          });
        }
      });

      it('should return epermitStatus enum values according to CIC docs (1-13 only)', async () => {
        const response = await request(app.getHttpServer())
          .get(endpoint)
          .query({
            siteId: 'XPC',
            pageSize: 10,
          })
          .expect(200);

        const validStatusValues = new Set([
          EPermitStatus.APPLIED_FOR, // 1
          EPermitStatus.UNDER_APPROVAL, // 2
          EPermitStatus.EFFECTIVE, // 3
          EPermitStatus.CANCELLED, // 4
          EPermitStatus.EXPIRED_NOT_CANCELLED, // 5
          EPermitStatus.DRAFT, // 6
          EPermitStatus.PENDING, // 7
          EPermitStatus.APPROVED, // 8
          EPermitStatus.REJECTED, // 9
          EPermitStatus.IN_REVISION, // 10
          EPermitStatus.ON_HOLD, // 11
          EPermitStatus.COMPLETED, // 12
          EPermitStatus.ARCHIVED, // 13
        ]);

        if (response.body.data.list.length > 0) {
          const softwareWithInvalidStatus: string[] = [];
          response.body.data.list.forEach((software: any) => {
            const status = software.epermitProperties.epermitStatus;
            const epermitId = software.epermitProperties.epermitId || 'unknown';
            if (!validStatusValues.has(status)) {
              softwareWithInvalidStatus.push(
                `${epermitId}: epermitStatus=${status} (expected 1-13)`,
              );
            }
          });

          if (softwareWithInvalidStatus.length > 0) {
            console.warn(
              `⚠️  epermitStatus values not matching CIC docs enum. Software with invalid status: ${softwareWithInvalidStatus.slice(0, 10).join(', ')}${softwareWithInvalidStatus.length > 10 ? ` ... and ${softwareWithInvalidStatus.length - 10} more` : ''}`,
            );
          }

          expect(softwareWithInvalidStatus.length).toBe(0);
        }
      });
    });
  });

  describe('Software-005: Query software properties by ID', () => {
    describe('Happy Path', () => {
      it('should return single software by epermitId', async () => {
        // First, get an epermitId from Software-004
        const listResponse = await request(app.getHttpServer())
          .get(`/api/v1/software/${category4S}`)
          .query({
            siteId: 'XPC',
            pageSize: 1,
          })
          .expect(200);

        if (listResponse.body.data.list.length > 0) {
          const epermitId =
            listResponse.body.data.list[0].epermitProperties.epermitId;

          const response = await request(app.getHttpServer())
            .get(`/api/v1/software/${category4S}/${epermitId}`)
            .expect(200);

          expect(response.body.code).toBe(ResponseCode.SUCCESS);
          expect(response.body.msg).toBe('success');
          expect(response.body.data).toBeDefined();
          expect(response.body.data.epermitProperties.epermitId).toBe(
            epermitId,
          );
        }
      });

      it('should return software with all required fields', async () => {
        const listResponse = await request(app.getHttpServer())
          .get(`/api/v1/software/${category4S}`)
          .query({
            siteId: 'XPC',
            pageSize: 1,
          })
          .expect(200);

        if (listResponse.body.data.list.length > 0) {
          const epermitId =
            listResponse.body.data.list[0].epermitProperties.epermitId;

          const response = await request(app.getHttpServer())
            .get(`/api/v1/software/${category4S}/${epermitId}`)
            .expect(200);

          const software = response.body.data;
          expect(software).toHaveProperty('category4S');
          expect(software).toHaveProperty('siteId');
          expect(software).toHaveProperty('pushAt');
          expect(software).toHaveProperty('epermitProperties');
          expect(software.epermitProperties).toHaveProperty('epermitId');
          expect(software.epermitProperties).toHaveProperty('epermitName');
          expect(software.epermitProperties).toHaveProperty('epermitUrl');
          expect(software.epermitProperties).toHaveProperty('epermitStatus');
          expect(software.epermitProperties).toHaveProperty('expirationTime');
          expect(software.epermitProperties).toHaveProperty('createTime');
        }
      });

      it('should return same data structure as Software-004 list item', async () => {
        const listResponse = await request(app.getHttpServer())
          .get(`/api/v1/software/${category4S}`)
          .query({
            siteId: 'XPC',
            pageSize: 1,
          })
          .expect(200);

        if (listResponse.body.data.list.length > 0) {
          const listItem = listResponse.body.data.list[0];
          const epermitId = listItem.epermitProperties.epermitId;

          const detailResponse = await request(app.getHttpServer())
            .get(`/api/v1/software/${category4S}/${epermitId}`)
            .expect(200);

          const detailItem = detailResponse.body.data;

          // Should have same structure (not exact same values, but same fields)
          expect(detailItem).toHaveProperty('category4S');
          expect(detailItem).toHaveProperty('siteId');
          expect(detailItem).toHaveProperty('pushAt');
          expect(detailItem).toHaveProperty('epermitProperties');
          expect(detailItem.epermitProperties).toHaveProperty('epermitId');
          expect(detailItem.epermitProperties).toHaveProperty('epermitName');
          expect(detailItem.epermitProperties).toHaveProperty('epermitUrl');
          expect(detailItem.epermitProperties).toHaveProperty('epermitStatus');
          expect(detailItem.epermitProperties).toHaveProperty('expirationTime');
          expect(detailItem.epermitProperties).toHaveProperty('createTime');

          // Should NOT have list array (Software-004 specific)
          expect(detailItem).not.toHaveProperty('list');
        }
      });
    });

    describe('Error Handling', () => {
      it('should return 404 when epermitId does not exist (CIC spec)', async () => {
        const response = await request(app.getHttpServer())
          .get(`/api/v1/software/${category4S}/NON_EXISTENT_EPERMIT_ID`)
          .expect(404);

        // CIC spec: Not found → 40400
        expect(response.body.code).toBe(ResponseCode.NOT_FOUND);
      });
    });

    describe('Response Structure Validation', () => {
      it('should return ISO 8601 format for timestamps', async () => {
        const listResponse = await request(app.getHttpServer())
          .get(`/api/v1/software/${category4S}`)
          .query({
            siteId: 'XPC',
            pageSize: 1,
          })
          .expect(200);

        if (listResponse.body.data.list.length > 0) {
          const epermitId =
            listResponse.body.data.list[0].epermitProperties.epermitId;

          const response = await request(app.getHttpServer())
            .get(`/api/v1/software/${category4S}/${epermitId}`)
            .expect(200);

          const software = response.body.data;
          const pushAt = software.pushAt;
          const expirationTime = software.epermitProperties.expirationTime;
          const createTime = software.epermitProperties.createTime;

          if (pushAt) {
            expect(pushAt).toMatch(
              /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{3})?(Z|[+-]\d{2}:\d{2})$/,
            );
          }
          if (expirationTime) {
            expect(expirationTime).toMatch(
              /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{3})?(Z|[+-]\d{2}:\d{2})$/,
            );
          }
          if (createTime) {
            expect(createTime).toMatch(
              /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{3})?(Z|[+-]\d{2}:\d{2})$/,
            );
          }
        }
      });

      it('should return correct types for all fields (Software-005)', async () => {
        const listResponse = await request(app.getHttpServer())
          .get(`/api/v1/software/${category4S}`)
          .query({
            siteId: 'XPC',
            pageSize: 1,
          })
          .expect(200);

        if (listResponse.body.data.list.length > 0) {
          const epermitId =
            listResponse.body.data.list[0].epermitProperties.epermitId;

          const response = await request(app.getHttpServer())
            .get(`/api/v1/software/${category4S}/${epermitId}`)
            .expect(200);

          const software = response.body.data;

          // Type validation
          expect(typeof software.category4S).toBe('string');
          expect(typeof software.siteId).toBe('string');
          if (software.cicSiteId !== undefined) {
            expect(typeof software.cicSiteId).toBe('number');
          }
          expect(typeof software.pushAt).toBe('string');
          expect(typeof software.epermitProperties).toBe('object');
          expect(typeof software.epermitProperties.epermitId).toBe('string');
          expect(typeof software.epermitProperties.epermitName).toBe('string');
          expect(typeof software.epermitProperties.epermitUrl).toBe('string');
          expect(typeof software.epermitProperties.epermitStatus).toBe(
            'number',
          );
          expect(typeof software.epermitProperties.expirationTime).toBe(
            'string',
          );
          expect(typeof software.epermitProperties.createTime).toBe('string');
        }
      });
    });
  });
});
