import { createMockGasSensor } from './mock-factories';

/**
 * Create mock GasSensor repository
 */
export function createMockGasSensorRepository() {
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
export function setupMockGasSensorRepository(
  mockRepository: ReturnType<typeof createMockGasSensorRepository>,
) {
  mockRepository.findAll.mockResolvedValue([createMockGasSensor()]);
  mockRepository.findByPk.mockResolvedValue(createMockGasSensor());
  mockRepository.findAndCountAll.mockResolvedValue({
    rows: [createMockGasSensor()],
    count: 1,
  });
}
