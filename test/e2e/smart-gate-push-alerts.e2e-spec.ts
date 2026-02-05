/**
 * Smart Gate Push Service - Alert E2E Tests
 * CIC SSSS API Framework Baseline v0.12 - Alert-001/002
 * Category: others (Smart Gate encoded as SMART_GATE, projected as OTHERS)
 *
 * Tests handleAlertCreate and handleAlertUpdate handlers
 * with real CMP API calls to verify CIC payload contract and HTTP 200 response.
 */
import { SmartGatePushService } from '../../src/modules/smart-gate/services/smart-gate-push.service';
import { SmartGateDeviceMapper } from '../../src/modules/smart-gate/mappers/smart-gate-device.mapper';
import { SmartGateDevice } from '../../src/modules/smart-gate/entities/smart-gate-device.entity';
import { getAlertMessageFromSmartGate } from '../../src/modules/smart-gate/constants';
import { InOutType } from '../../src/modules/smart-gate/enums/InOutType';
import {
  createSmartGatePushTestModule,
  SmartGatePushTestContext,
} from './support/push-test.module';
import {
  callCmpApi,
  CicResponseCode,
  getCmpAccessToken,
} from './helpers/cmp-auth.helper';
import {
  createSmartGateAlertEvent,
  createSmartGateDevice,
  createPushMessage,
  createInvalidJsonPushMessage,
  EMPTY_SITE_MAPPING,
} from './support/smart-gate-push.fixtures';
import {
  assertAlertPayloadStructure,
  assertIso8601,
  assertSmartGateDeviceSn,
} from './support/cic-assertions';

describe('Smart Gate Push Service - Alerts (E2E)', () => {
  let suiteToken: string;
  let lastCmpResponse: { status: number; data: unknown } | null = null;
  let service: SmartGatePushService;
  let cmpCallApiMock: jest.Mock;
  let mockCompanyService: SmartGatePushTestContext['mockCompanyService'];
  let sharedDeviceId: string;

  beforeAll(async () => {
    suiteToken = await getCmpAccessToken();
  });

  beforeEach(async () => {
    lastCmpResponse = null;

    const realCallApi: jest.Mock = jest
      .fn()
      .mockImplementation(
        async (
          endpoint: string,
          method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE' = 'GET',
          data?: unknown,
        ) => {
          const response = await callCmpApi(endpoint, method, data, suiteToken);
          lastCmpResponse = response;
          return response.data;
        },
      );

    const context = await createSmartGatePushTestModule(realCallApi);
    service = context.service;
    cmpCallApiMock = context.cmpCallApiMock;
    mockCompanyService = context.mockCompanyService;

    // Ensure a shared device exists on CMP before pushing alerts
    const deviceMapper = context.module.get<SmartGateDeviceMapper>(
      SmartGateDeviceMapper,
    );
    const rawDevice = createSmartGateDevice();
    const mappedDevices = await deviceMapper.toCreate(rawDevice);
    const devicePayload = mappedDevices[0];

    // Use the mapped deviceSn as the logical device_id for alerts
    sharedDeviceId = String(devicePayload.deviceSn);

    await callCmpApi('/api/v1/devices', 'POST', [devicePayload], suiteToken);
    // reset lastCmpResponse because above is direct helper call
    lastCmpResponse = null;
    cmpCallApiMock.mockClear();
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  // ===========================================================================
  // handleAlertCreate (Alert-001)
  // ===========================================================================

  describe('handleAlertCreate (Alert-001)', () => {
    describe('CMP API Contract', () => {
      it('SP-SG-AC-000: should complete successfully when CMP returns 200 status (success response)', async () => {
        const event = createSmartGateAlertEvent({
          device_id: sharedDeviceId,
        });
        const message = createPushMessage([event]);

        await expect(
          service.handleAlertCreate(message),
        ).resolves.toBeUndefined();

        expect(cmpCallApiMock).toHaveBeenCalledTimes(1);
        const [endpoint, method, body] = cmpCallApiMock.mock.calls[0];
        expect(endpoint).toBe('/api/v1/alerts');
        expect(method).toBe('POST');

        const payload = body as Record<string, unknown>[];
        expect(payload).toHaveLength(1);
        assertAlertPayloadStructure(payload[0]);
        assertSmartGateDeviceSn(payload[0].deviceSn, sharedDeviceId);
        assertIso8601(payload[0].pushAt, 'pushAt');

        // Verify HTTP 200 status and CIC success code from real CMP API
        expect(lastCmpResponse).not.toBeNull();
        expect(lastCmpResponse!.status).toBe(200);
        const responseData = lastCmpResponse!.data as {
          code?: number;
          msg?: string;
        };
        expect(responseData.code).toBe(CicResponseCode.SUCCESS);
      });

      it('SP-SG-AC-001: should call CMP Alert-001 (POST /api/v1/alerts) with an array body when multiple events are received', async () => {
        const events = [
          createSmartGateAlertEvent({
            id: 'event-log-001',
            device_id: sharedDeviceId,
          }),
          createSmartGateAlertEvent({
            id: 'event-log-002',
            device_id: sharedDeviceId,
          }),
          createSmartGateAlertEvent({
            id: 'event-log-003',
            device_id: sharedDeviceId,
          }),
        ];
        const message = createPushMessage(events);

        await service.handleAlertCreate(message);

        expect(cmpCallApiMock).toHaveBeenCalledTimes(1);
        const [, , body] = cmpCallApiMock.mock.calls[0];
        const payload = body as unknown[];
        expect(payload).toHaveLength(3);
      });

      it('SP-SG-AC-003: should fall back siteId=company_code and omit cicSiteId when no site mapping exists', async () => {
        mockCompanyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue(
          EMPTY_SITE_MAPPING,
        );

        const event = createSmartGateAlertEvent({
          company_code: 'UNKNOWN_SITE',
        });
        const message = createPushMessage([event]);

        await service.handleAlertCreate(message);

        const [, , body] = cmpCallApiMock.mock.calls[0];
        const payload = body as Record<string, unknown>[];
        expect(payload[0].siteId).toBe('UNKNOWN_SITE');
        expect(payload[0].cicSiteId).toBeUndefined();
      });

      it('SP-SG-AC-004: should generate localized alertMessage based on Smart Gate event data', async () => {
        const event = createSmartGateAlertEvent({
          worker_name: 'Alice',
          employee_id: 'EMP-123',
          inout_type: InOutType.IN,
          deviceName: 'Gate A',
        });
        const message = createPushMessage([event]);

        await service.handleAlertCreate(message);

        const [, , body] = cmpCallApiMock.mock.calls[0];
        const payload = body as Record<string, unknown>[];
        const alertProperties = payload[0].alertProperties as Record<
          string,
          unknown
        >;
        const alertMessage = alertProperties.alertMessage as Record<
          string,
          string
        >;
        const expectedMessage = getAlertMessageFromSmartGate(
          event as unknown as any,
        );
        expect(alertMessage).toEqual(expectedMessage);
      });

      it('SP-SG-AC-005: should encode deviceSn as SMART_GATE.{device_id}', async () => {
        const event = createSmartGateAlertEvent({
          device_id: 'smart-gate-device-xyz',
        });
        const message = createPushMessage([event]);

        await service.handleAlertCreate(message);

        const [, , body] = cmpCallApiMock.mock.calls[0];
        const payload = body as Record<string, unknown>[];
        assertSmartGateDeviceSn(payload[0].deviceSn, 'smart-gate-device-xyz');
      });

      it('SP-SG-AC-006: should output pushAt and alertTime in ISO 8601 with timezone', async () => {
        const event = createSmartGateAlertEvent({
          event_time: new Date('2025-01-15T10:30:00.000Z'),
        });
        const message = createPushMessage([event]);

        await service.handleAlertCreate(message);

        const [, , body] = cmpCallApiMock.mock.calls[0];
        const payload = body as Record<string, unknown>[];
        assertIso8601(payload[0].pushAt, 'pushAt');
        const alertProperties = payload[0].alertProperties as Record<
          string,
          unknown
        >;
        assertIso8601(alertProperties.alertTime, 'alertTime');
      });
    });

    describe('Edge Cases', () => {
      it('SP-SG-AC-010: should no-op and not call CMP when the input array is empty', async () => {
        const message = createPushMessage<unknown[]>([]);

        await service.handleAlertCreate(message);

        expect(cmpCallApiMock).not.toHaveBeenCalled();
      });

      it('SP-SG-AC-011: should not call CMP when the input JSON is invalid (handler catches)', async () => {
        const message = createInvalidJsonPushMessage();

        await service.handleAlertCreate(message);

        expect(cmpCallApiMock).not.toHaveBeenCalled();
      });

      it('SP-SG-AC-012: should still call CMP when company_code is empty (current behavior, no validation on alerts)', async () => {
        const event = createSmartGateAlertEvent({
          company_code: '',
        });
        const message = createPushMessage([event]);

        await service.handleAlertCreate(message);

        expect(cmpCallApiMock).toHaveBeenCalledTimes(1);
      });
    });
  });

  // ===========================================================================
  // handleAlertUpdate (Alert-002)
  // ===========================================================================

  describe('handleAlertUpdate (Alert-002)', () => {
    it('SP-SG-AU-000: should call CMP Alert-002 (PATCH /api/v1/alerts/{alertId}) when one valid alert update event is received', async () => {
      const event = createSmartGateAlertEvent({
        id: 'event-log-001',
      });
      const message = createPushMessage([event]);

      await service.handleAlertUpdate(message);

      expect(cmpCallApiMock).toHaveBeenCalledTimes(1);
      const [endpoint, method, body] = cmpCallApiMock.mock.calls[0];
      expect(endpoint).toBe('/api/v1/alerts/event-log-001');
      expect(method).toBe('PATCH');

      const payload = body as Record<string, unknown>;
      expect(payload).toHaveProperty('category4S');
      expect(payload).toHaveProperty('siteId');
      expect(payload).toHaveProperty('deviceSn');
      expect(payload).toHaveProperty('alertProperties');
      expect(payload).not.toHaveProperty('pushAt');
    });

    it('SP-SG-AU-001: should call CMP once per alert when multiple update events are received', async () => {
      const events = [
        createSmartGateAlertEvent({ id: 'event-log-001' }),
        createSmartGateAlertEvent({ id: 'event-log-002' }),
        createSmartGateAlertEvent({ id: 'event-log-003' }),
      ];
      const message = createPushMessage(events);

      await service.handleAlertUpdate(message);

      expect(cmpCallApiMock).toHaveBeenCalledTimes(3);
      const endpoints = cmpCallApiMock.mock.calls.map((call) => call[0]);
      expect(endpoints).toContain('/api/v1/alerts/event-log-001');
      expect(endpoints).toContain('/api/v1/alerts/event-log-002');
      expect(endpoints).toContain('/api/v1/alerts/event-log-003');
    });

    it('SP-SG-AU-002: should strip pushAt field from alert update payloads', async () => {
      const event = createSmartGateAlertEvent({
        id: 'event-log-010',
      });
      const message = createPushMessage([event]);

      await service.handleAlertUpdate(message);

      const [, , body] = cmpCallApiMock.mock.calls[0];
      const payload = body as Record<string, unknown>;
      expect(payload.pushAt).toBeUndefined();
      const alertProperties = payload.alertProperties as Record<
        string,
        unknown
      >;
      expect(alertProperties.alertId).toBe('event-log-010');
    });

    it('SP-SG-AU-010: should no-op and not call CMP when the input array is empty', async () => {
      const message = createPushMessage<unknown[]>([]);

      await service.handleAlertUpdate(message);

      expect(cmpCallApiMock).not.toHaveBeenCalled();
    });
  });
});
