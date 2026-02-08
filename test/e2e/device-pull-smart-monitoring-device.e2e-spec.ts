/**
 * Device Pull APIs - smart-monitoring-device E2E Tests
 * CIC SSSS API Framework Baseline v0.12 - Device-004 & Device-005
 * Category: smart-monitoring-device (Appendix B p.103)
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
  assertSmartMonitoringDeviceFields,
  assertPushAtInRange,
} from './helpers/cic-assertions.helper';

describe('Device Pull APIs - smart-monitoring-device (E2E)', () => {
  let app: INestApplication;
  let authHeader: string;
  const testData = getTestDataConfig();
  const CATEGORY = 'smart-monitoring-device';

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
        assertSmartMonitoringDeviceFields(device);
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
        assertSmartMonitoringDeviceFields(device);
      }
    });

    it('should validate Appendix B required fields for smart-monitoring-device', async () => {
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

        // Optional but expected for smart-monitoring-device
        if (device.deviceProperties.deviceName !== undefined) {
          expect(typeof device.deviceProperties.deviceName).toBe('string');
        }

        // worker object is optional
        if (device.worker !== undefined) {
          expect(typeof device.worker).toBe('object');
          if (device.worker.workerId !== undefined) {
            expect(typeof device.worker.workerId).toBe('string');
          }
          if (device.worker.workerName !== undefined) {
            expect(typeof device.worker.workerName).toBe('string');
          }
        }

        // additionalProperties is optional
        if (device.additionalProperties !== undefined) {
          expect(typeof device.additionalProperties).toBe('object');
        }
      }
    });

    it('should filter by deviceSn when provided', async () => {
      // First get a device to know a valid SN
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
      const startTime = '2025-01-01T00:00:00+08:00';
      const endTime = '2030-12-31T23:59:59+08:00';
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
      // Get a known device SN from Device-004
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
      assertSmartMonitoringDeviceFields(device);
      expect(device.deviceProperties.deviceSn).toBe(knownDeviceSn);
      expect(device.category4S).toBe(CATEGORY);
    });

    it('should return 400 for non-existent deviceSn in this category', async () => {
      // SM prefix is for smart-monitoring-device
      const fakeDeviceSn = 'SM.non-existent-device-12345';

      const response = await request(app.getHttpServer())
        .get(`/api/v1/devices/${fakeDeviceSn}`)
        .set('Authorization', authHeader);

      // Should be 400 (BadRequest) or 404 (NotFound)
      expect([400, 404]).toContain(response.status);
    });

    it('should validate Appendix B required fields for single device', async () => {
      const response = await request(app.getHttpServer())
        .get(`/api/v1/devices/${knownDeviceSn}`)
        .set('Authorization', authHeader);

      expect(response.status).toBe(200);

      const device = response.body.data;

      // Common required fields
      expect(device).toHaveProperty('category4S', CATEGORY);
      expect(device).toHaveProperty('siteId');
      expect(typeof device.siteId).toBe('string');
      expect(device).toHaveProperty('pushAt');
      expect(device).toHaveProperty('deviceProperties');
      expect(device.deviceProperties).toHaveProperty('deviceSn');
      expect(typeof device.deviceProperties.deviceSn).toBe('string');

      // cicSiteId is recommended
      if (device.cicSiteId !== undefined) {
        expect(typeof device.cicSiteId).toBe('number');
      }
    });
  });
});
