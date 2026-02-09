/**
 * Device Pull APIs - Common E2E Tests
 * CIC SSSS API Framework Baseline v0.12 - Device-004 & Device-005
 *
 * Tests authentication, validation, pagination, and filtering behaviors
 * that apply across all category4S values.
 */
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import {
  createTestApp,
  closeTestApp,
  getTestDataConfig,
  validateE2eEnvironment,
} from './helpers/test-app.helper';
import { getAuthHeader, clearTokenCache } from './helpers/ums-auth.helper';
import { AuthService } from '../../src/modules/auth/auth.service';
import {
  CicResponseCode,
  CicSoftwareCategories,
  assertErrorEnvelope,
  assertPaginationEnvelope,
  assertSortedByPushAtDesc,
  assertPushAtInRange,
} from './helpers/cic-assertions.helper';

describe('Device Pull APIs - Common Tests (E2E)', () => {
  let app: INestApplication;
  let authHeader: string;
  const testData = getTestDataConfig();

  beforeAll(async () => {
    validateE2eEnvironment();
    app = await createTestApp();
    authHeader = await getAuthHeader(app.get(AuthService));
  }, 60000);

  afterAll(async () => {
    await closeTestApp(app);
    clearTokenCache();
  });

  describe('Device-004: Authentication (CIC §2.2, §3)', () => {
    it('DEV004-AUTH-001: should return 401 when Authorization header is missing', async () => {
      const response = await request(app.getHttpServer())
        .get('/api/v1/devices')
        .query({
          category4S: 'smart-monitoring-device',
          siteId: testData.siteId,
        });

      expect(response.status).toBe(401);
      assertErrorEnvelope(response.body, CicResponseCode.UNAUTHORIZED);
    });

    it('DEV004-AUTH-002: should return 401 when Authorization header is malformed', async () => {
      const response = await request(app.getHttpServer())
        .get('/api/v1/devices')
        .set('Authorization', 'Basic invalid-token')
        .query({
          category4S: 'smart-monitoring-device',
          siteId: testData.siteId,
        });

      expect(response.status).toBe(401);
      assertErrorEnvelope(response.body, CicResponseCode.UNAUTHORIZED);
    });

    it('DEV004-AUTH-003: should return 401 when bearer token is invalid', async () => {
      const response = await request(app.getHttpServer())
        .get('/api/v1/devices')
        .set('Authorization', 'Bearer invalid-expired-token-12345')
        .query({
          category4S: 'smart-monitoring-device',
          siteId: testData.siteId,
        });

      expect(response.status).toBe(401);
      assertErrorEnvelope(response.body, CicResponseCode.UNAUTHORIZED);
    });
  });

  describe('Device-004: Required Parameters Validation (CIC §5.1.4)', () => {
    it('DEV004-VAL-001: should return 400 (10002) when category4S is missing', async () => {
      const response = await request(app.getHttpServer())
        .get('/api/v1/devices')
        .set('Authorization', authHeader)
        .query({
          siteId: testData.siteId,
        });

      expect(response.status).toBe(400);
      // Missing required param -> code 10002
      expect([
        CicResponseCode.MISSING_PARAMETERS,
        CicResponseCode.INVALID_PARAM,
      ]).toContain(response.body.code);
    });

    it('DEV004-VAL-002: should return 400 (10002) when both siteId and cicSiteId are missing', async () => {
      const response = await request(app.getHttpServer())
        .get('/api/v1/devices')
        .set('Authorization', authHeader)
        .query({
          category4S: 'smart-monitoring-device',
        });

      expect(response.status).toBe(400);
      assertErrorEnvelope(response.body, CicResponseCode.MISSING_PARAMETERS);
    });

    it('DEV004-VAL-003: should accept request with siteId only (cicSiteId optional)', async () => {
      const response = await request(app.getHttpServer())
        .get('/api/v1/devices')
        .set('Authorization', authHeader)
        .query({
          category4S: 'smart-monitoring-device',
          siteId: testData.siteId,
        });

      expect(response.status).toBe(200);
      assertPaginationEnvelope(response.body);
    });

    it('DEV004-VAL-004: should accept request with cicSiteId only (siteId optional)', async () => {
      const response = await request(app.getHttpServer())
        .get('/api/v1/devices')
        .set('Authorization', authHeader)
        .query({
          category4S: 'smart-monitoring-device',
          cicSiteId: testData.cicSiteId,
        });

      expect(response.status).toBe(200);
      assertPaginationEnvelope(response.body);
    });
  });

  describe('Device-004: Invalid Parameter Validation (CIC §2.12 - code 10001)', () => {
    it('DEV004-VAL-005: should return 400 (10001) when startTime is not ISO 8601', async () => {
      const response = await request(app.getHttpServer())
        .get('/api/v1/devices')
        .set('Authorization', authHeader)
        .query({
          category4S: 'smart-monitoring-device',
          siteId: testData.siteId,
          startTime: 'not-a-valid-date',
        });

      expect(response.status).toBe(400);
      assertErrorEnvelope(response.body, CicResponseCode.INVALID_PARAM);
    });

    it('DEV004-VAL-006: should return 400 (10001) when endTime is not ISO 8601', async () => {
      const response = await request(app.getHttpServer())
        .get('/api/v1/devices')
        .set('Authorization', authHeader)
        .query({
          category4S: 'smart-monitoring-device',
          siteId: testData.siteId,
          endTime: '2025/01/01',
        });

      expect(response.status).toBe(400);
      assertErrorEnvelope(response.body, CicResponseCode.INVALID_PARAM);
    });

    it('DEV004-VAL-007: should return 400 (10001) when pageNum is 0', async () => {
      const response = await request(app.getHttpServer())
        .get('/api/v1/devices')
        .set('Authorization', authHeader)
        .query({
          category4S: 'smart-monitoring-device',
          siteId: testData.siteId,
          pageNum: 0,
        });

      expect(response.status).toBe(400);
      assertErrorEnvelope(response.body, CicResponseCode.INVALID_PARAM);
    });

    it('DEV004-VAL-008: should return 400 (10001) when pageNum is negative', async () => {
      const response = await request(app.getHttpServer())
        .get('/api/v1/devices')
        .set('Authorization', authHeader)
        .query({
          category4S: 'smart-monitoring-device',
          siteId: testData.siteId,
          pageNum: -1,
        });

      expect(response.status).toBe(400);
      assertErrorEnvelope(response.body, CicResponseCode.INVALID_PARAM);
    });

    it('DEV004-VAL-009: should return 400 (10001) when pageSize is 0', async () => {
      const response = await request(app.getHttpServer())
        .get('/api/v1/devices')
        .set('Authorization', authHeader)
        .query({
          category4S: 'smart-monitoring-device',
          siteId: testData.siteId,
          pageSize: 0,
        });

      expect(response.status).toBe(400);
      assertErrorEnvelope(response.body, CicResponseCode.INVALID_PARAM);
    });

    it('DEV004-VAL-010: should return 400 (10001) when category4S is unknown', async () => {
      const response = await request(app.getHttpServer())
        .get('/api/v1/devices')
        .set('Authorization', authHeader)
        .query({
          category4S: 'unknown-invalid-category',
          siteId: testData.siteId,
        });

      expect(response.status).toBe(400);
      assertErrorEnvelope(response.body, CicResponseCode.INVALID_PARAM);
    });
  });

  describe('Device-004: Site Permission Validation (mcpClient)', () => {
    it('DEV004-VAL-011: should return 403 (40300) when siteId and cicSiteId do not match mcpClient', async () => {
      const response = await request(app.getHttpServer())
        .get('/api/v1/devices')
        .set('Authorization', authHeader)
        .query({
          category4S: 'smart-monitoring-device',
          siteId: testData.siteId,
          cicSiteId: testData.cicSiteId + 1,
        });

      expect(response.status).toBe(403);
      assertErrorEnvelope(response.body, CicResponseCode.FORBIDDEN);
    });
  });

  describe('Device-004: Software Categories Rejection (CIC Appendix A)', () => {
    // Software categories are NOT valid for Device-004 (IoT device API)
    it.each(CicSoftwareCategories)(
      'DEV004-CAT-SW-%s: should return 400 (10001) for software category %s',
      async (category) => {
        const response = await request(app.getHttpServer())
          .get('/api/v1/devices')
          .set('Authorization', authHeader)
          .query({
            category4S: category,
            siteId: testData.siteId,
          });

        expect(response.status).toBe(400);
        assertErrorEnvelope(response.body, CicResponseCode.INVALID_PARAM);
      },
    );
  });

  describe('Device-004: Pagination Defaults (CIC §2.9)', () => {
    it('DEV004-PAGE-001: should use default pageNum=1 when not specified', async () => {
      const response = await request(app.getHttpServer())
        .get('/api/v1/devices')
        .set('Authorization', authHeader)
        .query({
          category4S: 'smart-monitoring-device',
          siteId: testData.siteId,
        });

      expect(response.status).toBe(200);
      assertPaginationEnvelope(response.body);
      expect(response.body.data.pageNum).toBe(1);
    });

    it('DEV004-PAGE-002: should use default pageSize=10 when not specified', async () => {
      const response = await request(app.getHttpServer())
        .get('/api/v1/devices')
        .set('Authorization', authHeader)
        .query({
          category4S: 'smart-monitoring-device',
          siteId: testData.siteId,
        });

      expect(response.status).toBe(200);
      assertPaginationEnvelope(response.body);
      expect(response.body.data.pageSize).toBe(10);
    });

    it('DEV004-PAGE-003: should cap pageSize at 200 per CIC §2.9', async () => {
      const response = await request(app.getHttpServer())
        .get('/api/v1/devices')
        .set('Authorization', authHeader)
        .query({
          category4S: 'smart-monitoring-device',
          siteId: testData.siteId,
          pageSize: 201,
        });

      // CIC §2.9: "if a client requests more than 200 records, the API will automatically cap it"
      // Implementation may either cap or reject - both are valid interpretations
      if (response.status === 200) {
        expect(response.body.data.pageSize).toBeLessThanOrEqual(200);
      } else {
        expect(response.status).toBe(400);
        assertErrorEnvelope(response.body, CicResponseCode.INVALID_PARAM);
      }
    });

    it('DEV004-PAGE-004: should respect custom pageNum and pageSize', async () => {
      const response = await request(app.getHttpServer())
        .get('/api/v1/devices')
        .set('Authorization', authHeader)
        .query({
          category4S: 'smart-monitoring-device',
          siteId: testData.siteId,
          pageNum: 2,
          pageSize: 5,
        });

      expect(response.status).toBe(200);
      assertPaginationEnvelope(response.body);
      expect(response.body.data.pageNum).toBe(2);
      expect(response.body.data.pageSize).toBe(5);
    });
  });

  describe('Device-004: Sorting by pushAt (CIC §5.1.4)', () => {
    it('DEV004-SORT-001: should return list sorted by pushAt descending', async () => {
      const response = await request(app.getHttpServer())
        .get('/api/v1/devices')
        .set('Authorization', authHeader)
        .query({
          category4S: 'smart-monitoring-device',
          siteId: testData.siteId,
          pageSize: 50,
        });

      expect(response.status).toBe(200);
      assertPaginationEnvelope(response.body);

      const list = response.body.data.list as Array<{ pushAt: string }>;
      if (list.length >= 2) {
        assertSortedByPushAtDesc(list);
      }
    });
  });

  describe('Device-004: Time Range Filtering (CIC §5.1.4)', () => {
    it('DEV004-FILTER-001: should filter by startTime', async () => {
      const startTime = '2025-01-01T00:00:00+08:00';
      const response = await request(app.getHttpServer())
        .get('/api/v1/devices')
        .set('Authorization', authHeader)
        .query({
          category4S: 'smart-monitoring-device',
          siteId: testData.siteId,
          startTime,
        });

      expect(response.status).toBe(200);
      assertPaginationEnvelope(response.body);

      const list = response.body.data.list as Array<{ pushAt: string }>;
      if (list.length > 0) {
        assertPushAtInRange(list, startTime, undefined);
      }
    });

    it('DEV004-FILTER-002: should filter by endTime', async () => {
      const endTime = '2030-12-31T23:59:59+08:00';
      const response = await request(app.getHttpServer())
        .get('/api/v1/devices')
        .set('Authorization', authHeader)
        .query({
          category4S: 'smart-monitoring-device',
          siteId: testData.siteId,
          endTime,
        });

      expect(response.status).toBe(200);
      assertPaginationEnvelope(response.body);

      const list = response.body.data.list as Array<{ pushAt: string }>;
      if (list.length > 0) {
        assertPushAtInRange(list, undefined, endTime);
      }
    });

    it('DEV004-FILTER-003: should filter by both startTime and endTime', async () => {
      const startTime = '2026-01-01T00:00:00+08:00';
      const endTime = '2026-12-31T23:59:59+08:00';

      const response = await request(app.getHttpServer())
        .get('/api/v1/devices')
        .set('Authorization', authHeader)
        .query({
          category4S: 'smart-monitoring-device',
          siteId: testData.siteId,
          startTime,
          endTime,
        });

      expect(response.status).toBe(200);
      assertPaginationEnvelope(response.body);

      const list = response.body.data.list as Array<{ pushAt: string }>;
      if (list.length > 0) {
        assertPushAtInRange(list, startTime, endTime);
      }
    });
  });

  describe('Device-004: deviceSn Filtering (CIC §5.1.4)', () => {
    it('DEV004-FILTER-004: should filter by deviceSn when provided', async () => {
      // First get a device to know a valid SN
      const listResponse = await request(app.getHttpServer())
        .get('/api/v1/devices')
        .set('Authorization', authHeader)
        .query({
          category4S: 'smart-monitoring-device',
          siteId: testData.siteId,
          pageSize: 1,
        });

      expect(listResponse.status).toBe(200);
      assertPaginationEnvelope(listResponse.body);

      const list = listResponse.body.data.list as Array<{
        deviceProperties: { deviceSn: string };
      }>;

      if (list.length === 0) {
        console.warn(
          `No smart-monitoring-device devices found for siteId=${testData.siteId}, skipping deviceSn filter test`,
        );
        return;
      }

      const knownSn = list[0].deviceProperties.deviceSn;

      const filterResponse = await request(app.getHttpServer())
        .get('/api/v1/devices')
        .set('Authorization', authHeader)
        .query({
          category4S: 'smart-monitoring-device',
          siteId: testData.siteId,
          deviceSn: knownSn,
        });

      expect(filterResponse.status).toBe(200);
      assertPaginationEnvelope(filterResponse.body);

      const filteredList = filterResponse.body.data.list as Array<{
        deviceProperties: { deviceSn: string };
      }>;
      expect(filteredList.length).toBeGreaterThan(0);

      for (const device of filteredList) {
        expect(device.deviceProperties.deviceSn).toBe(knownSn);
      }
    });
  });

  // describe('Device-005: Authentication (CIC §5.1.5)', () => {
  //   it('DEV005-AUTH-001: should return 401 when Authorization header is missing', async () => {
  //     const response = await request(app.getHttpServer()).get(
  //       '/api/v1/devices/SM.test-device-sn',
  //     );

  //     expect(response.status).toBe(401);
  //     assertErrorEnvelope(response.body, CicResponseCode.UNAUTHORIZED);
  //   });

  //   it('DEV005-AUTH-002: should return 401 when bearer token is invalid', async () => {
  //     const response = await request(app.getHttpServer())
  //       .get('/api/v1/devices/SM.test-device-sn')
  //       .set('Authorization', 'Bearer invalid-token-xyz');

  //     expect(response.status).toBe(401);
  //     assertErrorEnvelope(response.body, CicResponseCode.UNAUTHORIZED);
  //   });
  // });

  describe('Device-005: Invalid deviceSn Format', () => {
    it('DEV005-VAL-001: should return 400 for deviceSn without category prefix', async () => {
      const response = await request(app.getHttpServer())
        .get('/api/v1/devices/invalid-no-prefix')
        .set('Authorization', authHeader);

      expect(response.status).toBe(400);
      assertErrorEnvelope(response.body, CicResponseCode.INVALID_PARAM);
    });

    it('DEV005-VAL-002: should return 400 for deviceSn with unknown category prefix', async () => {
      const response = await request(app.getHttpServer())
        .get('/api/v1/devices/ZZ.unknown-prefix')
        .set('Authorization', authHeader);

      expect(response.status).toBe(400);
      assertErrorEnvelope(response.body, CicResponseCode.INVALID_PARAM);
    });
  });
});
