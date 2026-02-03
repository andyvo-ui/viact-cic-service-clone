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

describe('Software Pull APIs - Digitalised Tracking System (E2E)', () => {
  let app: INestApplication;
  const category4S = CicSoftwareCategory.DIGITALISED_TRACKING_SYSTEM;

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
    // This will override the ConfigService used by DatabaseModule
    // For other configs, we'll use values from .env.development (already loaded by dotenv)
    const mockConfigService = {
      get: (key: string) => {
        // Database config - return test config values (override)
        if (key === 'database.host') return dbConfig.host;
        if (key === 'database.port') return dbConfig.port;
        if (key === 'database.username') return dbConfig.username;
        if (key === 'database.password') return dbConfig.password;
        if (key === 'database.database') return dbConfig.database;
        if (key === 'database.logging') return true; // Enable SQL logging for debugging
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
        // Also handle nested keys like 'rabbitmq.exchange.name', 'rabbitmq.prefix'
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
            prefix: process.env.RABBITMQ_PREFIX || 'dev',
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
              durable: process.env.RABBITMQ_EXCHANGE_DURABLE !== 'false',
              type: process.env.RABBITMQ_EXCHANGE_TYPE || 'topic',
            },
            routingKey: {
              digitalizedTrackingSystem: {
                alert_created:
                  process.env
                    .CIC_DIGITALIZED_TRACKING_ALERT_CREATED_ROUTING_KEY ||
                  'digitalized_tracking_system.alerts.created',
                alert_updated:
                  process.env
                    .CIC_DIGITALIZED_TRACKING_ALERT_UPDATED_ROUTING_KEY ||
                  'digitalized_tracking_system.alerts.updated',
                software_created:
                  process.env
                    .CIC_DIGITALIZED_TRACKING_SOFTWARE_CREATED_ROUTING_KEY ||
                  'digitalized_tracking_system.softwares.created',
                software_updated:
                  process.env
                    .CIC_DIGITALIZED_TRACKING_SOFTWARE_UPDATED_ROUTING_KEY ||
                  'digitalized_tracking_system.softwares.updated',
                software_deleted:
                  process.env
                    .CIC_DIGITALIZED_TRACKING_SOFTWARE_DELETED_ROUTING_KEY ||
                  'digitalized_tracking_system.softwares.deleted',
              },
            },
          };
        }
        // Handle nested RabbitMQ config keys
        if (key === 'rabbitmq.exchange.name')
          return process.env.RABBITMQ_EXCHANGE_NAME || 'cic_sp.exchange';
        if (key === 'rabbitmq.prefix')
          return process.env.RABBITMQ_PREFIX || 'dev';
        // Handle all routing key configs for different modules
        if (key.startsWith('rabbitmq.routingKey.')) {
          const moduleName = key.replace('rabbitmq.routingKey.', '');
          // Return default routing keys for each module
          const defaultRoutingKeys: Record<string, Record<string, string>> = {
            digitalizedTrackingSystem: {
              alert_created: 'digitalized_tracking_system.alerts.created',
              alert_updated: 'digitalized_tracking_system.alerts.updated',
              software_created: 'digitalized_tracking_system.softwares.created',
              software_updated: 'digitalized_tracking_system.softwares.updated',
              software_deleted: 'digitalized_tracking_system.softwares.deleted',
            },
            scaffold: {
              device_created: 'scaffold.devices.created',
              device_updated: 'scaffold.devices.updated',
              device_deleted: 'scaffold.devices.deleted',
              measurement_created: 'scaffold.measurements.created',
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
        // For other config keys, return undefined to use default from config files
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
    // This ensures query parameters are transformed correctly (string -> number)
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
    // This ensures response format matches production (with code field)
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

        expect(response.body).toHaveProperty('code', 10000);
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

        expect(response.body.code).toBe(10000);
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
          // CIC spec (line 234 in cic_software.md): Sorting by createTime DESC
          // Verify that list is sorted by createTime descending
          for (let i = 0; i < list.length - 1; i++) {
            const currentCreateTime = list[i].plantToolProperties?.createTime;
            const nextCreateTime = list[i + 1].plantToolProperties?.createTime;

            if (currentCreateTime && nextCreateTime) {
              const current = new Date(currentCreateTime).getTime();
              const next = new Date(nextCreateTime).getTime();
              // Current should be >= next (descending order)
              expect(current).toBeGreaterThanOrEqual(next);
            }
          }
        }
      });

      it('should return software with plantToolProperties for digitalised-tracking-system', async () => {
        const response = await request(app.getHttpServer())
          .get(endpoint)
          .query({
            siteId: 'XPC',
            pageSize: 1,
          })
          .expect(200);

        if (response.body.data.list.length > 0) {
          const software = response.body.data.list[0];
          expect(software.category4S).toBe(category4S);
          // Digitalised-tracking-system uses plantToolProperties, not softwareProperties
          expect(software.plantToolProperties).toBeDefined();
          expect(software.plantToolProperties.machineId).toBeDefined();
        }
      });

      it('should return correct totalCount matching list length across pages', async () => {
        const page1 = await request(app.getHttpServer())
          .get(endpoint)
          .query({
            siteId: 'XPC',
            pageNum: 1,
            pageSize: 5,
          })
          .expect(200);

        const page2 = await request(app.getHttpServer())
          .get(endpoint)
          .query({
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
      it('should return 10002 when both siteId and cicSiteId are missing (CIC spec)', async () => {
        const response = await request(app.getHttpServer())
          .get(endpoint)
          .expect(400);

        // CIC spec: code 10002 = Missing parameters
        expect(response.body.code).toBe(10002);
        // Error message can be a string or array, but should mention siteId or cicSiteId
        const msg = response.body.msg;
        if (Array.isArray(msg)) {
          expect(
            msg.some((m: string) => m.toLowerCase().includes('siteid')),
          ).toBe(true);
        } else {
          expect(msg.toLowerCase()).toContain('siteid');
        }
      });

      it('should return empty list when no software matches', async () => {
        const response = await request(app.getHttpServer())
          .get(endpoint)
          .query({
            siteId: 'NON_EXISTENT_SITE_ID_12345',
          })
          .expect(200);

        expect(response.body.code).toBe(10000);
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

        // CIC spec: code 10001 = Invalid param
        expect(response.body.code).toBe(10001);
      });

      it('should return 10001 for invalid pageNum (zero) (CIC spec)', async () => {
        const response = await request(app.getHttpServer())
          .get(endpoint)
          .query({
            siteId: 'XPC',
            pageNum: 0,
          })
          .expect(400);

        // CIC spec: code 10001 = Invalid param
        expect(response.body.code).toBe(10001);
      });

      it('should return 10001 for invalid pageSize (exceeds max 200) (CIC spec)', async () => {
        const response = await request(app.getHttpServer())
          .get(endpoint)
          .query({
            siteId: 'XPC',
            pageSize: 201,
          })
          .expect(400);

        // CIC spec: code 10001 = Invalid param
        expect(response.body.code).toBe(10001);
      });

      it('should accept max pageSize (200)', async () => {
        const response = await request(app.getHttpServer())
          .get(endpoint)
          .query({
            siteId: 'XPC',
            pageSize: 200,
          })
          .expect(200);

        expect(response.body.data.pageSize).toBe(200);
        expect(response.body.data.list.length).toBeLessThanOrEqual(200);
      });

      it('should NOT support startTime/endTime parameters (unlike Device-004)', async () => {
        // Software-004 does not have startTime/endTime according to spec
        // If these params are passed, they should be ignored or return error
        const response = await request(app.getHttpServer())
          .get(endpoint)
          .query({
            siteId: 'XPC',
            startTime: '2025-01-01T00:00:00+08:00',
            endTime: '2025-01-31T23:59:59+08:00',
          });

        // Should either ignore the params (200) or return error (400)
        // Based on implementation, it might ignore them
        expect([200, 400]).toContain(response.status);
      });
    });

    describe('Response Structure Validation', () => {
      it('should return ISO 8601 format for createTime', async () => {
        const response = await request(app.getHttpServer())
          .get(endpoint)
          .query({
            siteId: 'XPC',
            pageSize: 1,
          })
          .expect(200);

        if (response.body.data.list.length > 0) {
          const software = response.body.data.list[0];
          const createTime =
            software.plantToolProperties?.createTime ||
            software.softwareProperties?.createTime;
          if (createTime) {
            // ISO 8601 format: YYYY-MM-DDTHH:mm:ss+HH:mm or YYYY-MM-DDTHH:mm:ssZ
            expect(createTime).toMatch(
              /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}([+-]\d{2}:\d{2}|Z)$/,
            );
          }
        }
      });

      it('should include required fields in plantToolProperties', async () => {
        const response = await request(app.getHttpServer())
          .get(endpoint)
          .query({
            siteId: 'XPC',
            pageSize: 1,
          })
          .expect(200);

        if (response.body.data.list.length > 0) {
          const software = response.body.data.list[0];
          expect(software.plantToolProperties).toBeDefined();
          expect(software.plantToolProperties.machineId).toBeDefined();
          expect(software.plantToolProperties.deviceSn).toBeDefined();
        }
      });
    });
  });

  describe('Software-005: Query software properties by ID', () => {
    describe('Happy Path', () => {
      it('should return single software by machineId', async () => {
        // First, get a machineId from Software-004
        const listResponse = await request(app.getHttpServer())
          .get(`/api/v1/software/${category4S}`)
          .query({
            siteId: 'XPC',
            pageSize: 1,
          })
          .expect(200);

        if (listResponse.body.data.list.length > 0) {
          const machineId =
            listResponse.body.data.list[0].plantToolProperties?.machineId;
          if (machineId) {
            const response = await request(app.getHttpServer())
              .get(`/api/v1/software/${category4S}/${machineId}`)
              .expect(200);

            expect(response.body.code).toBe(10000);
            expect(response.body.msg).toBe('success');
            expect(response.body.data).toBeDefined();
            expect(response.body.data.plantToolProperties).toBeDefined();
            expect(response.body.data.plantToolProperties.machineId).toBe(
              machineId,
            );
          }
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
          const machineId =
            listResponse.body.data.list[0].plantToolProperties?.machineId;
          if (machineId) {
            const response = await request(app.getHttpServer())
              .get(`/api/v1/software/${category4S}/${machineId}`)
              .expect(200);

            const software = response.body.data;
            expect(software.siteId).toBeDefined();
            expect(software.plantToolProperties).toBeDefined();
            expect(software.plantToolProperties.machineId).toBe(machineId);
            expect(software.plantToolProperties.deviceSn).toBeDefined();
          }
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
          const machineId = listItem.plantToolProperties?.machineId;
          if (machineId) {
            const detailResponse = await request(app.getHttpServer())
              .get(`/api/v1/software/${category4S}/${machineId}`)
              .expect(200);

            const detailItem = detailResponse.body.data;
            // Compare structure (not exact values, as some fields might differ)
            expect(detailItem.plantToolProperties).toBeDefined();
            expect(detailItem.category4S).toBe(listItem.category4S);
          }
        }
      });
    });

    describe('Edge Cases', () => {
      it('should return 400/404 when machineId does not exist', async () => {
        const response = await request(app.getHttpServer())
          .get(`/api/v1/software/${category4S}/NON_EXISTENT_MACHINE_ID_12345`)
          .expect(404); // 404 Not Found for non-existent resources

        // Response code should be 40400 (NOT_FOUND) - CIC spec
        expect(response.body.code).toBe(ResponseCode.NOT_FOUND);
      });

      it('should return 10001 for invalid category4S (CIC spec)', async () => {
        const response = await request(app.getHttpServer())
          .get(`/api/v1/software/invalid-category/MACHINE_ID`)
          .expect(400);

        // CIC spec: code 10001 = Invalid param
        expect(response.body.code).toBe(10001);
      });

      it('should return 400 when machineId is empty', async () => {
        const response = await request(app.getHttpServer())
          .get(`/api/v1/software/${category4S}/`)
          .expect(400); // Bad Request - empty machineId

        // Empty path parameter results in 400 (Bad Request) or 404 (Not Found)
        // Depending on route handling, it may be 400 or 404
        expect([400, 404]).toContain(response.status);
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
          const machineId =
            listResponse.body.data.list[0].plantToolProperties?.machineId;
          if (machineId) {
            const response = await request(app.getHttpServer())
              .get(`/api/v1/software/${category4S}/${machineId}`)
              .expect(200);

            const software = response.body.data;
            const createTime = software.plantToolProperties?.createTime;
            if (createTime) {
              expect(createTime).toMatch(
                /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}([+-]\d{2}:\d{2}|Z)$/,
              );
            }
          }
        }
      });
    });
  });
});
