import {
  createMockSmartLockDeviceInfo,
  createMockSmartLockEventLogs,
  createMockSmartLockAlarmEvent,
} from './mock-factories';

/**
 * Create mock SmartLockDeviceInfo repository
 */
export function createMockSmartLockDeviceInfoRepository() {
  return {
    findAll: jest.fn(),
    findByPk: jest.fn(),
    findAndCountAll: jest.fn(),
    findOne: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
    destroy: jest.fn(),
  };
}

/**
 * Create mock SmartLockEventLogs repository
 */
export function createMockSmartLockEventLogsRepository() {
  return {
    findAll: jest.fn(),
    findByPk: jest.fn(),
    findAndCountAll: jest.fn(),
    findOne: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
    destroy: jest.fn(),
  };
}

/**
 * Create mock SmartLockAlarmEvent repository
 */
export function createMockSmartLockAlarmEventRepository() {
  return {
    findAll: jest.fn(),
    findByPk: jest.fn(),
    findAndCountAll: jest.fn(),
    findOne: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
    destroy: jest.fn(),
  };
}

/**
 * Setup default mock repository responses
 */
export function setupMockSmartLockDeviceInfoRepository(
  mockRepository: ReturnType<typeof createMockSmartLockDeviceInfoRepository>,
) {
  mockRepository.findAll.mockResolvedValue([createMockSmartLockDeviceInfo()]);
  mockRepository.findByPk.mockResolvedValue(createMockSmartLockDeviceInfo());
  mockRepository.findAndCountAll.mockResolvedValue({
    rows: [createMockSmartLockDeviceInfo()],
    count: 1,
  });
}

/**
 * Setup default mock repository responses
 */
export function setupMockSmartLockEventLogsRepository(
  mockRepository: ReturnType<typeof createMockSmartLockEventLogsRepository>,
) {
  mockRepository.findAll.mockResolvedValue([createMockSmartLockEventLogs()]);
  mockRepository.findByPk.mockResolvedValue(createMockSmartLockEventLogs());
  mockRepository.findAndCountAll.mockResolvedValue({
    rows: [createMockSmartLockEventLogs()],
    count: 1,
  });
}

/**
 * Setup default mock repository responses
 */
export function setupMockSmartLockAlarmEventRepository(
  mockRepository: ReturnType<typeof createMockSmartLockAlarmEventRepository>,
) {
  mockRepository.findAll.mockResolvedValue([createMockSmartLockAlarmEvent()]);
  mockRepository.findByPk.mockResolvedValue(createMockSmartLockAlarmEvent());
  mockRepository.findAndCountAll.mockResolvedValue({
    rows: [createMockSmartLockAlarmEvent()],
    count: 1,
  });
}
