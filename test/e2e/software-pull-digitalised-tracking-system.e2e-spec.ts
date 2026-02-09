/* eslint-disable @typescript-eslint/no-unsafe-member-access */
/* eslint-disable @typescript-eslint/no-unsafe-assignment */
/* eslint-disable @typescript-eslint/no-unsafe-argument */
/* eslint-disable @typescript-eslint/no-unsafe-call */
/**
 * Software Pull APIs - digitalised-tracking-system E2E Tests
 * CIC SSSS API Framework Baseline v0.12 - Software-004 & Software-005
 * Category: digitalised-tracking-system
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
  assertPlantToolFields,
  assertSortedByCreateTimeDesc,
  assertErrorEnvelope,
  CicResponseCode,
} from './helpers/cic-assertions.helper';
import { ResponseCode } from '../../src/common/constants/response-code.constant';
import { CicSoftwareCategory } from '../../src/modules/mcp/enums/software-category.enum';

describe('Software Pull APIs - digitalised-tracking-system (E2E)', () => {
  let app: INestApplication;
  let authHeader: string;
  const testData = getTestDataConfig();
  const category4S = CicSoftwareCategory.DIGITALISED_TRACKING_SYSTEM;

  beforeAll(async () => {
    validateE2eEnvironment();
    app = await createTestApp();
    authHeader = await getAuthHeader(app.get(AuthService));
  }, 60000);

  afterAll(async () => {
    await closeTestApp(app);
    clearTokenCache();
  });

  describe(`Software-004: GET /api/v1/software/${category4S}`, () => {
    const endpoint = `/api/v1/software/${category4S}`;

    it(`should return software for siteId=${testData.siteId}`, async () => {
      const response = await request(app.getHttpServer())
        .get(endpoint)
        .set('Authorization', authHeader)
        .query({
          siteId: testData.siteId,
        });

      expect(response.status).toBe(200);
      assertPaginationEnvelope(response.body);

      const { list, totalCount } = response.body.data;

      expect(list.length).toBeGreaterThan(0);
      expect(totalCount).toBeGreaterThan(0);

      for (const software of list) {
        assertPlantToolFields(software);
      }
    });

    it(`should return software for cicSiteId=${testData.cicSiteId}`, async () => {
      const response = await request(app.getHttpServer())
        .get(endpoint)
        .set('Authorization', authHeader)
        .query({
          cicSiteId: testData.cicSiteId,
        });

      expect(response.status).toBe(200);
      assertPaginationEnvelope(response.body);

      const { list } = response.body.data;
      expect(list.length).toBeGreaterThan(0);
    });

    it('should use default pagination (pageNum=1, pageSize=10)', async () => {
      const response = await request(app.getHttpServer())
        .get(endpoint)
        .set('Authorization', authHeader)
        .query({
          siteId: testData.siteId,
        });

      expect(response.status).toBe(200);
      expect(response.body.data.pageNum).toBe(1);
      expect(response.body.data.pageSize).toBe(10);
    });

    it('should support custom pagination', async () => {
      const response = await request(app.getHttpServer())
        .get(endpoint)
        .set('Authorization', authHeader)
        .query({
          siteId: testData.siteId,
          pageNum: 2,
          pageSize: 5,
        });

      expect(response.status).toBe(200);
      expect(response.body.data.pageNum).toBe(2);
      expect(response.body.data.pageSize).toBe(5);
      expect(response.body.data.list.length).toBeLessThanOrEqual(5);
    });

    it('should return list sorted by createTime descending (CIC spec requirement)', async () => {
      const response = await request(app.getHttpServer())
        .get(endpoint)
        .set('Authorization', authHeader)
        .query({
          siteId: testData.siteId,
          pageSize: 10,
        });

      expect(response.status).toBe(200);

      const list = response.body.data.list;
      if (list.length > 1) {
        assertSortedByCreateTimeDesc(list);
      }
    });

    it('should return 10002 when both siteId and cicSiteId are missing (CIC spec)', async () => {
      const response = await request(app.getHttpServer())
        .get(endpoint)
        .set('Authorization', authHeader)
        .query({});

      expect(response.status).toBe(400);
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

    it('should return empty list when no software match', async () => {
      const response = await request(app.getHttpServer())
        .get(endpoint)
        .set('Authorization', authHeader)
        .query({
          siteId: 'NON_EXISTENT_SITE',
        });

      expect(response.status).toBe(200);
      expect(response.body.data.list).toEqual([]);
      expect(response.body.data.totalCount).toBe(0);
    });

    it('should return 10001 for invalid pageNum (negative) (CIC spec)', async () => {
      const response = await request(app.getHttpServer())
        .get(endpoint)
        .set('Authorization', authHeader)
        .query({
          siteId: testData.siteId,
          pageNum: -1,
        });

      expect(response.status).toBe(400);
      expect(response.body.code).toBe(ResponseCode.INVALID_PARAM);
    });

    it('should return 10001 for invalid pageSize (exceeds max 200) (CIC spec)', async () => {
      const response = await request(app.getHttpServer())
        .get(endpoint)
        .set('Authorization', authHeader)
        .query({
          siteId: testData.siteId,
          pageSize: 201,
        });

      expect(response.status).toBe(400);
      expect(response.body.code).toBe(ResponseCode.INVALID_PARAM);
    });

    it('should return 403 (40300) when siteId and cicSiteId do not match mcpClient', async () => {
      const response = await request(app.getHttpServer())
        .get(endpoint)
        .set('Authorization', authHeader)
        .query({
          siteId: testData.siteId,
          cicSiteId: testData.cicSiteId + 1,
        });

      expect(response.status).toBe(403);
      assertErrorEnvelope(response.body, CicResponseCode.FORBIDDEN);
    });

    it('should include all required fields in plantToolProperties', async () => {
      const response = await request(app.getHttpServer())
        .get(endpoint)
        .set('Authorization', authHeader)
        .query({
          siteId: testData.siteId,
          pageSize: 10,
        });

      expect(response.status).toBe(200);

      if (response.body.data.list.length > 0) {
        for (const software of response.body.data.list) {
          assertPlantToolFields(software);
        }
      }
    });

    it('should return correct types and ISO 8601 format for all fields', async () => {
      const response = await request(app.getHttpServer())
        .get(endpoint)
        .set('Authorization', authHeader)
        .query({
          siteId: testData.siteId,
          pageSize: 10,
        });

      expect(response.status).toBe(200);

      if (response.body.data.list.length > 0) {
        for (const software of response.body.data.list) {
          assertPlantToolFields(software);
        }
      }
    });

    it('should return voltage enum values according to CIC docs (1, 2, 3, or 4 only)', async () => {
      const response = await request(app.getHttpServer())
        .get(endpoint)
        .set('Authorization', authHeader)
        .query({
          siteId: testData.siteId,
          pageSize: 10,
        });

      expect(response.status).toBe(200);

      const validVoltageValues = new Set([1, 2, 3, 4]);

      if (response.body.data.list.length > 0) {
        response.body.data.list.forEach((software: unknown) => {
          const sw = software as {
            plantToolProperties: { voltage?: number; machineId: string };
          };
          const voltage = sw.plantToolProperties.voltage;
          if (
            voltage !== undefined &&
            voltage !== null &&
            !validVoltageValues.has(voltage)
          ) {
            // This test documents the gap - voltage=0 is not in CIC docs enum
            // Will fail if any software has voltage=0, which is current implementation default
            expect(validVoltageValues.has(voltage)).toBe(true);
          }
        });
      }
    });

    it('should return checkStatus enum values according to CIC docs (0, 1, or 2 only)', async () => {
      const response = await request(app.getHttpServer())
        .get(endpoint)
        .set('Authorization', authHeader)
        .query({
          siteId: testData.siteId,
          pageSize: 10,
        });

      expect(response.status).toBe(200);

      const validCheckStatusValues = new Set([0, 1, 2]);

      if (response.body.data.list.length > 0) {
        response.body.data.list.forEach((software: unknown) => {
          const sw = software as {
            plantToolProperties: { checkStatus: number };
          };
          const checkStatus = sw.plantToolProperties.checkStatus;
          expect(validCheckStatusValues.has(checkStatus)).toBe(true);
        });
      }
    });
  });

  describe(`Software-005: GET /api/v1/software/${category4S}/:id`, () => {
    let knownMachineId: string;

    describe('Authentication (CIC §2.2, §3)', () => {
      it('SW005-AUTH-001: should return 401 when Authorization header is missing', async () => {
        const response = await request(app.getHttpServer()).get(
          `/api/v1/software/${category4S}/test-id`,
        );

        expect(response.status).toBe(401);
        assertErrorEnvelope(response.body, CicResponseCode.UNAUTHORIZED);
      });

      it('SW005-AUTH-002: should return 401 when Authorization header is malformed', async () => {
        const response = await request(app.getHttpServer())
          .get(`/api/v1/software/${category4S}/test-id`)
          .set('Authorization', 'Basic invalid-token');

        expect(response.status).toBe(401);
        assertErrorEnvelope(response.body, CicResponseCode.UNAUTHORIZED);
      });

      it('SW005-AUTH-003: should return 401 when bearer token is invalid', async () => {
        const response = await request(app.getHttpServer())
          .get(`/api/v1/software/${category4S}/test-id`)
          .set('Authorization', 'Bearer invalid-expired-token-12345');

        expect(response.status).toBe(401);
        assertErrorEnvelope(response.body, CicResponseCode.UNAUTHORIZED);
      });
    });

    describe('Query by ID', () => {
      it('should return single software by machineId', async () => {
        // Get a known machineId first
        if (!knownMachineId) {
          const listResponse = await request(app.getHttpServer())
            .get(`/api/v1/software/${category4S}`)
            .set('Authorization', authHeader)
            .query({
              siteId: testData.siteId,
              pageSize: 1,
            });

          expect(listResponse.status).toBe(200);
          expect(listResponse.body.data.list.length).toBeGreaterThan(0);

          knownMachineId =
            listResponse.body.data.list[0].plantToolProperties.machineId;
        }
        const response = await request(app.getHttpServer())
          .get(`/api/v1/software/${category4S}/${knownMachineId}`)
          .set('Authorization', authHeader);

        expect(response.status).toBe(200);
        assertSuccessEnvelope(response.body);

        const software = response.body.data;
        expect(software.plantToolProperties.machineId).toBe(knownMachineId);
        expect(software.category4S).toBe(category4S);
      });

      it('should return 404 when machineId does not exist (CIC spec)', async () => {
        const response = await request(app.getHttpServer())
          .get(`/api/v1/software/${category4S}/NON_EXISTENT_MACHINE_ID`)
          .set('Authorization', authHeader);

        expect(response.status).toBe(404);
        expect(response.body.code).toBe(ResponseCode.NOT_FOUND);
      });

      it('should return correct types and ISO 8601 format for all fields', async () => {
        const response = await request(app.getHttpServer())
          .get(`/api/v1/software/${category4S}/${knownMachineId}`)
          .set('Authorization', authHeader);

        expect(response.status).toBe(200);

        const software = response.body.data;
        assertPlantToolFields(software);
      });
    });
  });
});
