/* eslint-disable @typescript-eslint/no-unsafe-member-access */
/* eslint-disable @typescript-eslint/no-unsafe-assignment */
/* eslint-disable @typescript-eslint/no-unsafe-argument */
/* eslint-disable @typescript-eslint/no-unsafe-call */
/**
 * Software Pull APIs - e-permit E2E Tests
 * CIC SSSS API Framework Baseline v0.12 - Software-004 & Software-005
 * Category: e-permit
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
  assertEpermitFields,
  assertSortedByCreateTimeDesc,
  assertErrorEnvelope,
  CicResponseCode,
} from './helpers/cic-assertions.helper';
import { ResponseCode } from '../../src/common/constants/response-code.constant';
import { CicSoftwareCategory } from '../../src/modules/mcp/enums/software-category.enum';
import { EPermitStatus } from '../../src/modules/mcp/enums/epermit-status.enum';

describe('Software Pull APIs - e-permit (E2E)', () => {
  let app: INestApplication;
  let authHeader: string;
  const testData = getTestDataConfig();
  const category4S = CicSoftwareCategory.E_PERMIT;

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
        assertEpermitFields(software);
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
          siteId: 'XPC',
          startTime: '2030-01-01T00:00:00+08:00',
          endTime: '2030-01-02T00:00:00+08:00',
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

    it('should include all required fields', async () => {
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
          assertEpermitFields(software);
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
          assertEpermitFields(software);
        }
      }
    });

    it('should return epermitStatus enum values according to CIC docs (1-13 only)', async () => {
      if (!authHeader) {
        throw new Error('authHeader is not initialized');
      }
      const response = await request(app.getHttpServer())
        .get(endpoint)
        .set('Authorization', authHeader)
        .query({
          siteId: testData.siteId,
          pageSize: 10,
        });

      expect(response.status).toBe(200);

      const validStatusValues = new Set([
        EPermitStatus.APPLIED_FOR,
        EPermitStatus.UNDER_APPROVAL,
        EPermitStatus.EFFECTIVE,
        EPermitStatus.CANCELLED,
        EPermitStatus.EXPIRED_NOT_CANCELLED,
        EPermitStatus.DRAFT,
        EPermitStatus.PENDING,
        EPermitStatus.APPROVED,
        EPermitStatus.REJECTED,
        EPermitStatus.IN_REVISION,
        EPermitStatus.ON_HOLD,
        EPermitStatus.COMPLETED,
        EPermitStatus.ARCHIVED,
      ]);

      if (response.body.data.list.length > 0) {
        response.body.data.list.forEach((software: unknown) => {
          const sw = software as {
            epermitProperties: { epermitStatus: number; epermitId: string };
          };
          const status = sw.epermitProperties.epermitStatus;
          expect(validStatusValues.has(status)).toBe(true);
        });
      }
    });
  });

  describe(`Software-005: GET /api/v1/software/${category4S}/:id`, () => {
    let knownEpermitId: string;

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
      it('should return single software by epermitId', async () => {
        if (!authHeader) {
          throw new Error('authHeader is not initialized');
        }
        // Get a known epermitId first
        if (!knownEpermitId) {
          const listResponse = await request(app.getHttpServer())
            .get(`/api/v1/software/${category4S}`)
            .set('Authorization', authHeader)
            .query({
              siteId: testData.siteId,
              pageSize: 1,
            });

          expect(listResponse.status).toBe(200);
          expect(listResponse.body.data.list.length).toBeGreaterThan(0);

          knownEpermitId =
            listResponse.body.data.list[0].epermitProperties.epermitId;
        }
        const response = await request(app.getHttpServer())
          .get(`/api/v1/software/${category4S}/${knownEpermitId}`)
          .set('Authorization', authHeader);

        expect(response.status).toBe(200);
        assertSuccessEnvelope(response.body);

        const software = response.body.data;
        expect(software.epermitProperties.epermitId).toBe(knownEpermitId);
        expect(software.category4S).toBe(category4S);
      });

      it('should return 404 when epermitId does not exist (CIC spec)', async () => {
        if (!authHeader) {
          throw new Error('authHeader is not initialized');
        }
        const response = await request(app.getHttpServer())
          .get(`/api/v1/software/${category4S}/NON_EXISTENT_EPERMIT_ID`)
          .set('Authorization', authHeader);

        expect(response.status).toBe(404);
        expect(response.body.code).toBe(ResponseCode.NOT_FOUND);
      });

      it('should return correct types and ISO 8601 format for all fields', async () => {
        if (!authHeader) {
          throw new Error('authHeader is not initialized');
        }
        if (!knownEpermitId) {
          throw new Error('knownEpermitId is not initialized');
        }
        const response = await request(app.getHttpServer())
          .get(`/api/v1/software/${category4S}/${knownEpermitId}`)
          .set('Authorization', authHeader);

        expect(response.status).toBe(200);

        const software = response.body.data;
        assertEpermitFields(software);
      });
    });
  });
});
