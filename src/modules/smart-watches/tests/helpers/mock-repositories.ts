import { createMockSmartWatch } from './mock-factories';

/**
 * Create mock SmartWatch repository
 */
export function createMockSmartWatchRepository() {
  return {
    findAll: jest.fn(),
    findByPk: jest.fn(),
    findAndCountAll: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
    destroy: jest.fn(),
  };
}

/**
 * Setup default mock repository responses
 */
export function setupMockSmartWatchRepository(
  mockRepository: ReturnType<typeof createMockSmartWatchRepository>,
) {
  mockRepository.findAll.mockResolvedValue([createMockSmartWatch()]);
  mockRepository.findByPk.mockResolvedValue(createMockSmartWatch());
  mockRepository.findAndCountAll.mockResolvedValue({
    rows: [createMockSmartWatch()],
    count: 1,
  });
}
