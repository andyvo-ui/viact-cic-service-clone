import { CicDeviceCategory } from '../../../src/modules/mcp/enums/device-category.enum';
import { encodeDeviceSn } from '../../../src/modules/device/device.utils';

export const ISO_8601_REGEX =
  /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,3})?(Z|[+-]\d{2}:\d{2})$/;

export function assertIso8601(value: unknown, fieldName: string): void {
  expect(typeof value).toBe('string');
  expect(value).toMatch(ISO_8601_REGEX);
}

export function assertOthersCategory(category4S: unknown): void {
  expect(typeof category4S).toBe('string');
  expect(category4S).toBe(CicDeviceCategory.OTHERS);
}

export function assertSmartGateDeviceSn(
  deviceSn: unknown,
  rawId: string,
): void {
  expect(typeof deviceSn).toBe('string');
  const expected = encodeDeviceSn(CicDeviceCategory.SMART_GATE, rawId);
  expect(deviceSn).toBe(expected);
}

export function assertDevicePayloadStructure(
  payload: Record<string, unknown>,
): void {
  expect(payload).toHaveProperty('category4S');
  expect(payload).toHaveProperty('siteId');
  expect(payload).toHaveProperty('pushAt');
  expect(payload).toHaveProperty('deviceProperties');

  assertOthersCategory(payload.category4S);
  assertIso8601(payload.pushAt, 'pushAt');

  const deviceProperties = payload.deviceProperties as Record<string, unknown>;

  expect(deviceProperties).toHaveProperty('deviceSn');
  expect(typeof deviceProperties.deviceSn).toBe('string');

  if (deviceProperties.deviceName !== undefined) {
    expect(typeof deviceProperties.deviceName).toBe('string');
  }

  if (deviceProperties.locationType !== undefined) {
    expect(deviceProperties.locationType).toBe(1);
  }

  if (deviceProperties.longitude !== undefined) {
    expect(typeof deviceProperties.longitude).toBe('string');
  }

  if (deviceProperties.latitude !== undefined) {
    expect(typeof deviceProperties.latitude).toBe('string');
  }
}

export function assertAlertPayloadStructure(
  payload: Record<string, unknown>,
): void {
  expect(payload).toHaveProperty('category4S');
  expect(payload).toHaveProperty('siteId');
  expect(payload).toHaveProperty('deviceSn');
  expect(payload).toHaveProperty('pushAt');
  expect(payload).toHaveProperty('alertProperties');

  assertOthersCategory(payload.category4S);
  assertIso8601(payload.pushAt, 'pushAt');

  const alertProperties = payload.alertProperties as Record<string, unknown>;

  expect(alertProperties).toHaveProperty('alertId');
  expect(alertProperties).toHaveProperty('alertType');
  expect(alertProperties).toHaveProperty('alertLevel');
  expect(alertProperties).toHaveProperty('alertStatus');
  expect(alertProperties).toHaveProperty('alertMessage');
  expect(alertProperties).toHaveProperty('alertTime');

  assertIso8601(alertProperties.alertTime, 'alertTime');

  const alertMessage = alertProperties.alertMessage as Record<string, string>;

  expect(alertMessage).toHaveProperty('en-HK');
  expect(alertMessage).toHaveProperty('zh-HK');
  expect(alertMessage).toHaveProperty('zh-CN');
}
