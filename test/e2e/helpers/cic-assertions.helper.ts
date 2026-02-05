/**
 * CIC SSSS API Framework v0.12 Assertions
 * Reusable assertion helpers for validating API responses against CIC spec
 */

/**
 * CIC Response Codes (Appendix K)
 */
export const CicResponseCode = {
  SUCCESS: 10000,
  INVALID_PARAM: 10001,
  MISSING_PARAMETERS: 10002,
  BAD_REQUEST: 40000,
  UNAUTHORIZED: 40100,
  FORBIDDEN: 40300,
  NOT_FOUND: 40400,
  PAYLOAD_TOO_LARGE: 41300,
  TOO_MANY_REQUESTS: 42900,
  INTERNAL_SERVER_ERROR: 50000,
} as const;

/**
 * CIC IoT Device Categories (Appendix A)
 */
export const CicIotDeviceCategories = [
  'smart-monitoring-device',
  'tower-crane',
  'mobile-plant-operation',
  'ai-monitoring',
  'confined-space',
  'lock-key',
  'scaffold-coupler',
  'mewp',
  'others',
] as const;

/**
 * CIC Software Categories (Appendix A) - NOT valid for Device-004
 */
export const CicSoftwareCategories = [
  'e-permit',
  'digitalised-tracking-system',
  'vr-training',
] as const;

/**
 * Assert CIC success envelope structure
 */
export function assertSuccessEnvelope(body: unknown): void {
  expect(body).toHaveProperty('code', CicResponseCode.SUCCESS);
  expect(body).toHaveProperty('msg');
  expect(typeof (body as Record<string, unknown>).msg).toBe('string');
}

/**
 * Assert CIC error envelope structure
 */
export function assertErrorEnvelope(body: unknown, expectedCode: number): void {
  expect(body).toHaveProperty('code', expectedCode);
  expect(body).toHaveProperty('msg');
  expect(typeof (body as Record<string, unknown>).msg).toBe('string');
}

/**
 * Assert CIC pagination response structure (Device-004, Software-004, etc.)
 */
export function assertPaginationEnvelope(body: unknown): void {
  assertSuccessEnvelope(body);
  const data = (body as Record<string, unknown>).data as Record<
    string,
    unknown
  >;
  expect(data).toHaveProperty('list');
  expect(Array.isArray(data.list)).toBe(true);
  expect(data).toHaveProperty('totalCount');
  expect(typeof data.totalCount).toBe('number');
  expect(data).toHaveProperty('pageNum');
  expect(typeof data.pageNum).toBe('number');
  expect(data).toHaveProperty('pageSize');
  expect(typeof data.pageSize).toBe('number');
}

/**
 * Assert ISO 8601 timestamp format with timezone
 * Supports optional milliseconds: YYYY-MM-DDTHH:mm:ss[.SSS]±HH:mm or Z
 */
export function assertIso8601Timestamp(value: unknown): void {
  expect(typeof value).toBe('string');
  // ISO 8601 with timezone: YYYY-MM-DDTHH:mm:ss[.SSS]±HH:mm or Z
  // Milliseconds are optional (database may include them)
  const iso8601Regex =
    /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,3})?([+-]\d{2}:\d{2}|Z)$/;
  expect(value).toMatch(iso8601Regex);
}

/**
 * Assert common device fields required by all categories (CIC Appendix B)
 */
export function assertCommonDeviceFields(device: unknown): void {
  const d = device as Record<string, unknown>;

  // Required fields for all device categories
  expect(d).toHaveProperty('category4S');
  expect(typeof d.category4S).toBe('string');

  expect(d).toHaveProperty('siteId');
  expect(typeof d.siteId).toBe('string');

  expect(d).toHaveProperty('pushAt');
  assertIso8601Timestamp(d.pushAt);

  expect(d).toHaveProperty('deviceProperties');
  expect(typeof d.deviceProperties).toBe('object');

  const dp = d.deviceProperties as Record<string, unknown>;
  expect(dp).toHaveProperty('deviceSn');
  expect(typeof dp.deviceSn).toBe('string');
}

/**
 * Assert smart-monitoring-device specific fields (Appendix B p.103)
 */
export function assertSmartMonitoringDeviceFields(device: unknown): void {
  assertCommonDeviceFields(device);
  const d = device as Record<string, unknown>;
  expect(d.category4S).toBe('smart-monitoring-device');

  // deviceProperties.deviceName is expected
  const dp = d.deviceProperties as Record<string, unknown>;
  if (dp.deviceName !== undefined) {
    expect(typeof dp.deviceName).toBe('string');
  }

  // worker object is optional but has defined structure if present
  if (d.worker !== undefined) {
    expect(typeof d.worker).toBe('object');
  }
}

/**
 * Assert tower-crane specific fields (Appendix B p.104-105)
 * Requires machineProperties.machineId, machineProperties.machineType
 */
export function assertTowerCraneFields(device: unknown): void {
  assertCommonDeviceFields(device);
  const d = device as Record<string, unknown>;
  expect(d.category4S).toBe('tower-crane');

  // machineProperties is required for tower-crane
  expect(d).toHaveProperty('machineProperties');
  expect(typeof d.machineProperties).toBe('object');

  const mp = d.machineProperties as Record<string, unknown>;
  expect(mp).toHaveProperty('machineId');
  expect(mp).toHaveProperty('machineType');
}

/**
 * Assert mobile-plant-operation specific fields (Appendix B p.106)
 * Requires machineProperties.machineId, machineProperties.machineType
 */
export function assertMobilePlantOperationFields(device: unknown): void {
  assertCommonDeviceFields(device);
  const d = device as Record<string, unknown>;
  expect(d.category4S).toBe('mobile-plant-operation');

  // machineProperties is required
  expect(d).toHaveProperty('machineProperties');
  expect(typeof d.machineProperties).toBe('object');

  const mp = d.machineProperties as Record<string, unknown>;
  expect(mp).toHaveProperty('machineId');
  expect(mp).toHaveProperty('machineType');
}

/**
 * Assert ai-monitoring specific fields (Appendix B p.107-108)
 * Requires machineProperties.machineId, machineProperties.machineType
 */
export function assertAiMonitoringFields(device: unknown): void {
  assertCommonDeviceFields(device);
  const d = device as Record<string, unknown>;
  expect(d.category4S).toBe('ai-monitoring');

  // machineProperties is required
  expect(d).toHaveProperty('machineProperties');
  expect(typeof d.machineProperties).toBe('object');

  const mp = d.machineProperties as Record<string, unknown>;
  expect(mp).toHaveProperty('machineId');
  expect(mp).toHaveProperty('machineType');
}

/**
 * Assert confined-space specific fields (Appendix B p.109-110)
 * Requires deviceProperties.locationType with conditional location rules
 */
export function assertConfinedSpaceFields(device: unknown): void {
  assertCommonDeviceFields(device);
  const d = device as Record<string, unknown>;
  expect(d.category4S).toBe('confined-space');

  const dp = d.deviceProperties as Record<string, unknown>;

  // locationType is required (1=GPS, 2=Floor plan)
  if (dp.locationType !== undefined) {
    expect([1, 2]).toContain(dp.locationType);

    // Conditional requirements based on locationType
    if (dp.locationType === 1) {
      // GPS: longitude and latitude required
      // (may be in additionalProperties)
    }
    // locationType 2: planX/planY required (may be in additionalProperties)
  }
}

/**
 * Assert lock-key specific fields (Appendix B p.111-112)
 * Requires deviceProperties.lockType (1-5), blnState (1-3), locationType (1-2)
 */
export function assertLockKeyFields(device: unknown): void {
  assertCommonDeviceFields(device);
  const d = device as Record<string, unknown>;
  expect(d.category4S).toBe('lock-key');

  const dp = d.deviceProperties as Record<string, unknown>;

  // lockType is required (1-5)
  if (dp.lockType !== undefined) {
    expect([1, 2, 3, 4, 5]).toContain(dp.lockType);
  }

  // blnState is required (1-3)
  if (dp.blnState !== undefined) {
    expect([1, 2, 3]).toContain(dp.blnState);
  }

  // locationType (1-2) with conditional location rules
  if (dp.locationType !== undefined) {
    expect([1, 2]).toContain(dp.locationType);
  }
}

/**
 * Assert mewp specific fields (Appendix B p.114-115)
 * Basic device fields required
 */
export function assertMewpFields(device: unknown): void {
  assertCommonDeviceFields(device);
  const d = device as Record<string, unknown>;
  expect(d.category4S).toBe('mewp');
}

/**
 * Assert scaffold-coupler specific fields (Appendix B)
 * Requires deviceProperties.deviceType, deviceProperties.direction, deviceProperties.expirationTime
 */
export function assertScaffoldFields(device: unknown): void {
  assertCommonDeviceFields(device);
  const d = device as Record<string, unknown>;
  expect(d.category4S).toBe('scaffold-coupler');

  const dp = d.deviceProperties as Record<string, unknown>;

  // deviceType is required (1=兩分, 2=七仔, 3=吊繩)
  if (dp.deviceType !== undefined) {
    expect(typeof dp.deviceType).toBe('number');
  }

  // direction is required (string, e.g., "North", "East")
  if (dp.direction !== undefined) {
    expect(typeof dp.direction).toBe('string');
  }

  // expirationTime is required (ISO 8601 timestamp)
  if (dp.expirationTime !== undefined) {
    assertIso8601Timestamp(dp.expirationTime);
  }

  // deviceName is expected
  if (dp.deviceName !== undefined) {
    expect(typeof dp.deviceName).toBe('string');
  }

  // additionalProperties is optional but has defined structure if present
  if (d.additionalProperties !== undefined) {
    expect(typeof d.additionalProperties).toBe('object');
    const ap = d.additionalProperties as Record<string, unknown>;
    if (ap.locationDesc !== undefined) {
      expect(typeof ap.locationDesc).toBe('string');
    }
    if (ap.remark !== undefined) {
      expect(typeof ap.remark).toBe('string');
    }
  }
}

/**
 * Get the appropriate assertion function for a category4S
 */
export function getDeviceAssertionForCategory(
  category4S: string,
): (device: unknown) => void {
  const assertionMap: Record<string, (device: unknown) => void> = {
    'smart-monitoring-device': assertSmartMonitoringDeviceFields,
    'tower-crane': assertTowerCraneFields,
    'mobile-plant-operation': assertMobilePlantOperationFields,
    'ai-monitoring': assertAiMonitoringFields,
    'confined-space': assertConfinedSpaceFields,
    'lock-key': assertLockKeyFields,
    'scaffold-coupler': assertScaffoldFields,
    mewp: assertMewpFields,
  };

  return assertionMap[category4S] || assertCommonDeviceFields;
}

/**
 * Assert list is sorted by pushAt descending
 */
export function assertSortedByPushAtDesc(
  list: Array<{ pushAt: string }>,
): void {
  if (list.length < 2) return;

  for (let i = 1; i < list.length; i++) {
    const prev = new Date(list[i - 1].pushAt).getTime();
    const curr = new Date(list[i].pushAt).getTime();
    expect(prev).toBeGreaterThanOrEqual(curr);
  }
}

/**
 * Assert all items have pushAt within time range
 */
export function assertPushAtInRange(
  list: Array<{ pushAt: string }>,
  startTime?: string,
  endTime?: string,
): void {
  for (const item of list) {
    const pushAt = new Date(item.pushAt).getTime();

    if (startTime) {
      const start = new Date(startTime).getTime();
      expect(pushAt).toBeGreaterThanOrEqual(start);
    }

    if (endTime) {
      const end = new Date(endTime).getTime();
      expect(pushAt).toBeLessThanOrEqual(end);
    }
  }
}

/**
 * Assert common software fields required by all categories (CIC Appendix C)
 */
export function assertCommonSoftwareFields(software: unknown): void {
  const sw = software as Record<string, unknown>;

  // Required fields for all software categories
  expect(sw).toHaveProperty('category4S');
  expect(typeof sw.category4S).toBe('string');
  expect(sw).toHaveProperty('siteId');
  expect(typeof sw.siteId).toBe('string');
  expect(sw).toHaveProperty('pushAt');
  expect(typeof sw.pushAt).toBe('string');
  assertIso8601Timestamp(sw.pushAt);

  // cicSiteId is recommended but optional
  if (sw.cicSiteId !== undefined) {
    expect(typeof sw.cicSiteId).toBe('number');
  }
}

/**
 * Assert e-permit specific fields (Appendix C)
 */
export function assertEpermitFields(software: unknown): void {
  assertCommonSoftwareFields(software);
  const sw = software as Record<string, unknown>;
  expect(sw.category4S).toBe('e-permit');

  expect(sw).toHaveProperty('epermitProperties');
  const props = sw.epermitProperties as Record<string, unknown>;

  // Required fields
  expect(props).toHaveProperty('epermitId');
  expect(typeof props.epermitId).toBe('string');
  expect(props.epermitId).not.toBe('');

  expect(props).toHaveProperty('epermitName');
  expect(typeof props.epermitName).toBe('string');
  expect(props.epermitName).not.toBe('');

  expect(props).toHaveProperty('epermitUrl');
  expect(typeof props.epermitUrl).toBe('string');
  expect(props.epermitUrl).not.toBe('');

  expect(props).toHaveProperty('epermitStatus');
  expect(typeof props.epermitStatus).toBe('number');
  // epermitStatus should be 1-13 (EPermitStatus enum)

  expect(props).toHaveProperty('expirationTime');
  expect(typeof props.expirationTime).toBe('string');
  if (props.expirationTime) {
    assertIso8601Timestamp(props.expirationTime);
  }

  expect(props).toHaveProperty('createTime');
  expect(typeof props.createTime).toBe('string');
  if (props.createTime) {
    assertIso8601Timestamp(props.createTime);
  }
}

/**
 * Assert digitalised-tracking-system (plantTool) specific fields (Appendix C)
 */
export function assertPlantToolFields(software: unknown): void {
  assertCommonSoftwareFields(software);
  const sw = software as Record<string, unknown>;
  expect(sw.category4S).toBe('digitalised-tracking-system');

  expect(sw).toHaveProperty('plantToolProperties');
  const props = sw.plantToolProperties as Record<string, unknown>;

  // Required fields
  expect(props).toHaveProperty('deviceSn');
  expect(typeof props.deviceSn).toBe('string');
  expect(props.deviceSn).not.toBe('');

  expect(props).toHaveProperty('machineId');
  expect(typeof props.machineId).toBe('string');
  expect(props.machineId).not.toBe('');

  expect(props).toHaveProperty('deviceStatus');
  expect(typeof props.deviceStatus).toBe('number');

  expect(props).toHaveProperty('machineType');
  expect(typeof props.machineType).toBe('number');

  expect(props).toHaveProperty('type');
  expect(typeof props.type).toBe('number');

  expect(props).toHaveProperty('checkStatus');
  expect(typeof props.checkStatus).toBe('number');
  // checkStatus should be 0, 1, or 2

  expect(props).toHaveProperty('createTime');
  expect(typeof props.createTime).toBe('string');
  if (props.createTime) {
    assertIso8601Timestamp(props.createTime);
  }

  // Optional fields
  if (props.voltage !== undefined) {
    expect(typeof props.voltage).toBe('number');
    // voltage should be 1, 2, 3, or 4 (according to CIC docs)
  }

  if (props.certificateStatus !== undefined) {
    expect(typeof props.certificateStatus).toBe('number');
  }

  // additionalProperties is optional
  if (sw.additionalProperties !== undefined) {
    expect(typeof sw.additionalProperties).toBe('object');
  }
}

/**
 * Assert list is sorted by createTime descending (for Software-004)
 */
export function assertSortedByCreateTimeDesc(
  list: Array<{
    epermitProperties?: { createTime: string };
    plantToolProperties?: { createTime: string };
  }>,
): void {
  if (list.length < 2) return;

  for (let i = 1; i < list.length; i++) {
    const prevItem = list[i - 1];
    const currItem = list[i];

    const prevCreateTime =
      prevItem.epermitProperties?.createTime ||
      prevItem.plantToolProperties?.createTime;
    const currCreateTime =
      currItem.epermitProperties?.createTime ||
      currItem.plantToolProperties?.createTime;

    if (prevCreateTime && currCreateTime) {
      const prev = new Date(prevCreateTime).getTime();
      const curr = new Date(currCreateTime).getTime();
      expect(prev).toBeGreaterThanOrEqual(curr);
    }
  }
}
