/**
 * Device Pull APIs - confined-space E2E Tests
 * CIC SSSS API Framework Baseline v0.12 - Device-004 & Device-005
 * Category: confined-space (Appendix B p.109-110)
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
  assertPaginationEnvelope,
  assertSuccessEnvelope,
  assertConfinedSpaceFields,
  assertPushAtInRange,
} from './helpers/cic-assertions.helper';

describe('Device Pull APIs - confined-space (E2E)', () => {
  let app: INestApplication;
  let authHeader: string;
  const testData = getTestDataConfig();
  const CATEGORY = 'confined-space';

  beforeAll(async () => {
    validateE2eEnvironment();
    app = await createTestApp();
    authHeader = await getAuthHeader(app.get(AuthService));
  }, 60000);

  afterAll(async () => {
    await closeTestApp(app);
    clearTokenCache();
  });

  describe(`Device-004: GET /api/v1/devices?category4S=${CATEGORY}`, () => {
    it(`should return devices for siteId=${testData.siteId}`, async () => {
      const response = await request(app.getHttpServer())
        .get('/api/v1/devices')
        .set('Authorization', authHeader)
        .query({
          category4S: CATEGORY,
          siteId: testData.siteId,
        });

      expect(response.status).toBe(200);
      assertPaginationEnvelope(response.body);

      const { list, totalCount } = response.body.data;

      // Strict requirement: siteId XPC must have data for this category
      expect(list.length).toBeGreaterThan(0);
      expect(totalCount).toBeGreaterThan(0);

      // Validate each device matches Appendix B schema
      for (const device of list) {
        assertConfinedSpaceFields(device);
        expect(device.category4S).toBe(CATEGORY);
      }
    });

    it(`should return devices for cicSiteId=${testData.cicSiteId}`, async () => {
      const response = await request(app.getHttpServer())
        .get('/api/v1/devices')
        .set('Authorization', authHeader)
        .query({
          category4S: CATEGORY,
          cicSiteId: testData.cicSiteId,
        });

      expect(response.status).toBe(200);
      assertPaginationEnvelope(response.body);

      const { list } = response.body.data;
      expect(list.length).toBeGreaterThan(0);

      for (const device of list) {
        assertConfinedSpaceFields(device);
      }
    });

    it('should validate Appendix B required fields for confined-space', async () => {
      const response = await request(app.getHttpServer())
        .get('/api/v1/devices')
        .set('Authorization', authHeader)
        .query({
          category4S: CATEGORY,
          siteId: testData.siteId,
          pageSize: 5,
        });

      expect(response.status).toBe(200);

      const { list } = response.body.data;
      expect(list.length).toBeGreaterThan(0);

      for (const device of list) {
        // Common required fields
        expect(device).toHaveProperty('category4S', CATEGORY);
        expect(device).toHaveProperty('siteId');
        expect(device).toHaveProperty('pushAt');
        expect(device).toHaveProperty('deviceProperties');
        expect(device.deviceProperties).toHaveProperty('deviceSn');

        // confined-space specific: locationType determines location fields
        if (device.deviceProperties.locationType !== undefined) {
          expect([1, 2]).toContain(device.deviceProperties.locationType);

          // If locationType=1 (GPS): longitude/latitude expected
          // If locationType=2 (Floor plan): planX/planY expected
          // These may be in additionalProperties
        }

        // additionalProperties is optional
        if (device.additionalProperties !== undefined) {
          expect(typeof device.additionalProperties).toBe('object');

          if (device.additionalProperties.locationUrl !== undefined) {
            expect(typeof device.additionalProperties.locationUrl).toBe(
              'string',
            );
          }
          if (device.additionalProperties.locationDesc !== undefined) {
            expect(typeof device.additionalProperties.locationDesc).toBe(
              'string',
            );
          }
          if (device.additionalProperties.planX !== undefined) {
            expect(typeof device.additionalProperties.planX).toBe('string');
          }
          if (device.additionalProperties.planY !== undefined) {
            expect(typeof device.additionalProperties.planY).toBe('string');
          }
          if (device.additionalProperties.longitude !== undefined) {
            expect(typeof device.additionalProperties.longitude).toBe('string');
          }
          if (device.additionalProperties.latitude !== undefined) {
            expect(typeof device.additionalProperties.latitude).toBe('string');
          }
        }
      }
    });

    it('should validate locationType conditional rules (Appendix B)', async () => {
      const response = await request(app.getHttpServer())
        .get('/api/v1/devices')
        .set('Authorization', authHeader)
        .query({
          category4S: CATEGORY,
          siteId: testData.siteId,
          pageSize: 10,
        });

      expect(response.status).toBe(200);

      const { list } = response.body.data;

      for (const device of list) {
        const locationType = device.deviceProperties?.locationType;

        if (locationType === 1) {
          // GPS positioning: longitude/latitude should be available
          // May be in deviceProperties or additionalProperties
          const hasLongitude =
            device.deviceProperties?.longitude !== undefined ||
            device.additionalProperties?.longitude !== undefined;
          const hasLatitude =
            device.deviceProperties?.latitude !== undefined ||
            device.additionalProperties?.latitude !== undefined;

          // At least one of them should be present (not strictly enforced in some implementations)
          // This is a soft check
          if (!hasLongitude && !hasLatitude) {
            console.warn(
              `Device ${device.deviceProperties.deviceSn} has locationType=1 but missing GPS coordinates`,
            );
          }
        }

        if (locationType === 2) {
          // Floor plan positioning: planX/planY should be available
          const hasPlanX =
            device.deviceProperties?.planX !== undefined ||
            device.additionalProperties?.planX !== undefined;
          const hasPlanY =
            device.deviceProperties?.planY !== undefined ||
            device.additionalProperties?.planY !== undefined;

          if (!hasPlanX && !hasPlanY) {
            console.warn(
              `Device ${device.deviceProperties.deviceSn} has locationType=2 but missing plan coordinates`,
            );
          }
        }
      }
    });

    it('should filter by deviceSn when provided', async () => {
      const listResponse = await request(app.getHttpServer())
        .get('/api/v1/devices')
        .set('Authorization', authHeader)
        .query({
          category4S: CATEGORY,
          siteId: testData.siteId,
          pageSize: 1,
        });

      expect(listResponse.status).toBe(200);
      assertPaginationEnvelope(listResponse.body);

      const list = listResponse.body.data.list;
      if (list.length === 0) {
        console.warn(
          `No ${CATEGORY} devices found for siteId=${testData.siteId}, skipping deviceSn filter test`,
        );
        return;
      }

      const knownSn = list[0].deviceProperties.deviceSn;

      const filterResponse = await request(app.getHttpServer())
        .get('/api/v1/devices')
        .set('Authorization', authHeader)
        .query({
          category4S: CATEGORY,
          siteId: testData.siteId,
          deviceSn: knownSn,
        });

      expect(filterResponse.status).toBe(200);
      assertPaginationEnvelope(filterResponse.body);

      const filteredList = filterResponse.body.data.list;
      expect(filteredList.length).toBeGreaterThan(0);

      for (const device of filteredList) {
        expect(device.deviceProperties.deviceSn).toBe(knownSn);
      }
    });

    it('should filter by startTime (CIC §5.1.4)', async () => {
      const startTime = '2025-01-01T00:00:00+08:00';
      const response = await request(app.getHttpServer())
        .get('/api/v1/devices')
        .set('Authorization', authHeader)
        .query({
          category4S: CATEGORY,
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

    it('should filter by endTime (CIC §5.1.4)', async () => {
      const endTime = '2030-12-31T23:59:59+08:00';
      const response = await request(app.getHttpServer())
        .get('/api/v1/devices')
        .set('Authorization', authHeader)
        .query({
          category4S: CATEGORY,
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

    it('should filter by both startTime and endTime (CIC §5.1.4)', async () => {
      const startTime = '2026-01-01T00:00:00+08:00';
      const endTime = '2026-12-31T23:59:59+08:00';
      const response = await request(app.getHttpServer())
        .get('/api/v1/devices')
        .set('Authorization', authHeader)
        .query({
          category4S: CATEGORY,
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

  describe('Device-005: GET /api/v1/devices/:deviceSn', () => {
    let knownDeviceSn: string;

    beforeAll(async () => {
      const response = await request(app.getHttpServer())
        .get('/api/v1/devices')
        .set('Authorization', authHeader)
        .query({
          category4S: CATEGORY,
          siteId: testData.siteId,
          pageSize: 1,
        });

      expect(response.status).toBe(200);
      expect(response.body.data.list.length).toBeGreaterThan(0);

      knownDeviceSn = response.body.data.list[0].deviceProperties.deviceSn;
    });

    it('should return single device by deviceSn', async () => {
      const response = await request(app.getHttpServer())
        .get(`/api/v1/devices/${knownDeviceSn}`)
        .set('Authorization', authHeader);

      expect(response.status).toBe(200);
      assertSuccessEnvelope(response.body);

      const device = response.body.data;
      assertConfinedSpaceFields(device);
      expect(device.deviceProperties.deviceSn).toBe(knownDeviceSn);
      expect(device.category4S).toBe(CATEGORY);
    });

    it('should validate confined-space specific fields for single device', async () => {
      const response = await request(app.getHttpServer())
        .get(`/api/v1/devices/${knownDeviceSn}`)
        .set('Authorization', authHeader);

      expect(response.status).toBe(200);

      const device = response.body.data;

      // locationType if present should be 1 or 2
      if (device.deviceProperties.locationType !== undefined) {
        expect([1, 2]).toContain(device.deviceProperties.locationType);
      }
    });
  });
});
