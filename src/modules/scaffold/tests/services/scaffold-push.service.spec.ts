/* eslint-disable @typescript-eslint/unbound-method */
import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { ScaffoldPushService } from '../../services/scaffold-push.service';
import { McpService } from '../../../mcp/services/mcp.service';
import { CmpOAuthService } from '../../../mcp/services/cmp-oauth.service';
import { ScaffoldDeviceMapper } from '../../mappers/scaffold-device.mapper';
import { ScaffoldMeasurementMapper } from '../../mappers/scaffold-measurement.mapper';
import ScaffoldDevice from '../../entities/scaffold-device.entity';
import ScaffoldAlert from '../../entities/scaffold-alert.entity';
import {
  createMockScaffoldDevice,
  createMockScaffoldAlert,
} from '../helpers/mock-factories';
import {
  createMockMessageQueueService,
  createMockConfigService,
  createMockMcpService,
  createMockCmpOAuthService,
  createMockDeviceMapper,
  createMockMeasurementMapper,
} from '../helpers/mock-services';

describe('ScaffoldPushService', () => {
  let service: ScaffoldPushService;
  let mcpService: ReturnType<typeof createMockMcpService>;
  let cmpOAuthService: ReturnType<typeof createMockCmpOAuthService>;
  let deviceMapper: ReturnType<typeof createMockDeviceMapper>;
  let measurementMapper: ReturnType<typeof createMockMeasurementMapper>;

  const mockMessageQueueService = createMockMessageQueueService();
  const mockConfigService = createMockConfigService();

  beforeEach(async () => {
    const mockMcpService = createMockMcpService();
    const mockCmpOAuthService = createMockCmpOAuthService();
    const mockDeviceMapper = createMockDeviceMapper();
    const mockMeasurementMapper = createMockMeasurementMapper();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ScaffoldPushService,
        {
          provide: McpService,
          useValue: mockMcpService,
        },
        {
          provide: CmpOAuthService,
          useValue: mockCmpOAuthService,
        },
        {
          provide: ScaffoldDeviceMapper,
          useValue: mockDeviceMapper,
        },
        {
          provide: ScaffoldMeasurementMapper,
          useValue: mockMeasurementMapper,
        },
        {
          provide: 'IMessageQueueService',
          useValue: mockMessageQueueService,
        },
        {
          provide: ConfigService,
          useValue: mockConfigService,
        },
      ],
    }).compile();

    service = module.get<ScaffoldPushService>(ScaffoldPushService);
    mcpService = module.get(McpService);
    cmpOAuthService = module.get(CmpOAuthService);
    deviceMapper = module.get(ScaffoldDeviceMapper);
    measurementMapper = module.get(ScaffoldMeasurementMapper);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('handleDeviceCreate', () => {
    it('should process single device and call pushDevices', async () => {
      const mockDevice = createMockScaffoldDevice();

      const message = {
        content: Buffer.from(JSON.stringify([mockDevice])),
      };

      await service.handleDeviceCreate(message);

      expect(mcpService.pushDevices).toHaveBeenCalledTimes(1);
      const calledWith = mcpService.pushDevices.mock
        .calls[0][0] as ScaffoldDevice[];
      expect(calledWith).toHaveLength(1);
      expect(calledWith[0].id).toBe(mockDevice.id);
      expect(mcpService.pushDevices).toHaveBeenCalledWith(
        expect.any(Array),
        deviceMapper,
      );
    });

    it('should process multiple devices and call pushDevices once', async () => {
      const mockDevices = [
        createMockScaffoldDevice({ id: 'device-1', device_id: 'DEV-001' }),
        createMockScaffoldDevice({ id: 'device-2', device_id: 'DEV-002' }),
      ];

      const message = {
        content: Buffer.from(JSON.stringify(mockDevices)),
      };

      await service.handleDeviceCreate(message);

      expect(mcpService.pushDevices).toHaveBeenCalledTimes(1);
      const calledWith = mcpService.pushDevices.mock
        .calls[0][0] as ScaffoldDevice[];
      expect(calledWith).toHaveLength(2);
      expect(calledWith[0].id).toBe(mockDevices[0].id);
      expect(calledWith[1].id).toBe(mockDevices[1].id);
      expect(mcpService.pushDevices).toHaveBeenCalledWith(
        expect.any(Array),
        deviceMapper,
      );
    });

    it('should return early if content is empty array', async () => {
      const message = {
        content: Buffer.from(JSON.stringify([])),
      };

      await service.handleDeviceCreate(message);

      expect(mcpService.pushDevices).not.toHaveBeenCalled();
    });

    it('should handle error and log it', async () => {
      const mockDevice = createMockScaffoldDevice();

      const error = new Error('Push failed');
      mcpService.pushDevices.mockRejectedValueOnce(error);

      const message = {
        content: Buffer.from(JSON.stringify([mockDevice])),
      };

      await service.handleDeviceCreate(message);

      expect(mcpService.pushDevices).toHaveBeenCalledTimes(1);
      // Error should be caught and logged, not thrown
    });

    it('should handle error and log it if JSON parsing fails', async () => {
      const loggerSpy = jest.spyOn(service['logger'], 'error');
      const message = {
        content: Buffer.from('invalid json'),
      };

      await service.handleDeviceCreate(message);

      expect(mcpService.pushDevices).not.toHaveBeenCalled();
      expect(loggerSpy).toHaveBeenCalledWith(
        expect.stringContaining('Error handleDeviceCreate'),
      );
    });
  });

  describe('handleDeviceUpdate', () => {
    it('should process single device and call updateDevices', async () => {
      const mockDevice = createMockScaffoldDevice({
        name: 'Updated Device',
      });

      const message = {
        content: Buffer.from(JSON.stringify([mockDevice])),
      };

      await service.handleDeviceUpdate(message);

      expect(mcpService.updateDevices).toHaveBeenCalledTimes(1);
      const calledWith = mcpService.updateDevices.mock
        .calls[0][0] as ScaffoldDevice[];
      expect(calledWith).toHaveLength(1);
      expect(calledWith[0].id).toBe(mockDevice.id);
      expect(mcpService.updateDevices).toHaveBeenCalledWith(
        expect.any(Array),
        deviceMapper,
      );
    });

    it('should process multiple devices and call updateDevices once', async () => {
      const mockDevices = [
        createMockScaffoldDevice({ id: 'device-1', device_id: 'DEV-001' }),
        createMockScaffoldDevice({ id: 'device-2', device_id: 'DEV-002' }),
      ];

      const message = {
        content: Buffer.from(JSON.stringify(mockDevices)),
      };

      await service.handleDeviceUpdate(message);

      expect(mcpService.updateDevices).toHaveBeenCalledTimes(1);
      const calledWith = mcpService.updateDevices.mock
        .calls[0][0] as ScaffoldDevice[];
      expect(calledWith).toHaveLength(2);
      expect(calledWith[0].id).toBe(mockDevices[0].id);
      expect(calledWith[1].id).toBe(mockDevices[1].id);
      expect(mcpService.updateDevices).toHaveBeenCalledWith(
        expect.any(Array),
        deviceMapper,
      );
    });

    it('should return early if content is empty array', async () => {
      const message = {
        content: Buffer.from(JSON.stringify([])),
      };

      await service.handleDeviceUpdate(message);

      expect(mcpService.updateDevices).not.toHaveBeenCalled();
    });

    it('should handle error and log it', async () => {
      const mockDevice = createMockScaffoldDevice();

      const error = new Error('Update failed');
      mcpService.updateDevices.mockRejectedValueOnce(error);

      const message = {
        content: Buffer.from(JSON.stringify([mockDevice])),
      };

      await service.handleDeviceUpdate(message);

      expect(mcpService.updateDevices).toHaveBeenCalledTimes(1);
      // Error should be caught and logged, not thrown
    });
  });

  describe('handleDeviceDelete', () => {
    it('should process single device and call deleteDevices', async () => {
      const mockDevice = createMockScaffoldDevice();

      const message = {
        content: Buffer.from(JSON.stringify([mockDevice])),
      };

      await service.handleDeviceDelete(message);

      expect(mcpService.deleteDevices).toHaveBeenCalledTimes(1);
      const calledWith = mcpService.deleteDevices.mock
        .calls[0][0] as ScaffoldDevice[];
      expect(calledWith).toHaveLength(1);
      expect(calledWith[0].id).toBe(mockDevice.id);
      expect(mcpService.deleteDevices).toHaveBeenCalledWith(
        expect.any(Array),
        deviceMapper,
      );
    });

    it('should process multiple devices and call deleteDevices once', async () => {
      const mockDevices = [
        createMockScaffoldDevice({ id: 'device-1', device_id: 'DEV-001' }),
        createMockScaffoldDevice({ id: 'device-2', device_id: 'DEV-002' }),
      ];

      const message = {
        content: Buffer.from(JSON.stringify(mockDevices)),
      };

      await service.handleDeviceDelete(message);

      expect(mcpService.deleteDevices).toHaveBeenCalledTimes(1);
      const calledWith = mcpService.deleteDevices.mock
        .calls[0][0] as ScaffoldDevice[];
      expect(calledWith).toHaveLength(2);
      expect(calledWith[0].id).toBe(mockDevices[0].id);
      expect(calledWith[1].id).toBe(mockDevices[1].id);
      expect(mcpService.deleteDevices).toHaveBeenCalledWith(
        expect.any(Array),
        deviceMapper,
      );
    });

    it('should return early if content is empty array', async () => {
      const message = {
        content: Buffer.from(JSON.stringify([])),
      };

      await service.handleDeviceDelete(message);

      expect(mcpService.deleteDevices).not.toHaveBeenCalled();
    });

    it('should handle error and log it', async () => {
      const mockDevice = createMockScaffoldDevice();

      const error = new Error('Delete failed');
      mcpService.deleteDevices.mockRejectedValueOnce(error);

      const message = {
        content: Buffer.from(JSON.stringify([mockDevice])),
      };

      await service.handleDeviceDelete(message);

      expect(mcpService.deleteDevices).toHaveBeenCalledTimes(1);
      // Error should be caught and logged, not thrown
    });
  });

  describe('handleMeasurementCreate', () => {
    it('should process single alert and call CMP API', async () => {
      const mockAlert = createMockScaffoldAlert();
      const mockMeasurements = [
        {
          category4S: 'scaffold-coupler',
          siteId: 'XPC',
          deviceSn: 'SC.34cdb08fab3a',
          pushAt: new Date().toISOString(),
          measurements: [],
        },
      ];

      measurementMapper.toCmpMeasurements.mockResolvedValue(mockMeasurements);

      const message = {
        content: Buffer.from(JSON.stringify(mockAlert)),
      };

      await service.handleMeasurementCreate(message);

      expect(measurementMapper.toCmpMeasurements).toHaveBeenCalledTimes(1);
      expect(cmpOAuthService.callApi).toHaveBeenCalledTimes(1);
      expect(cmpOAuthService.callApi).toHaveBeenCalledWith(
        '/api/v1/measurements',
        'POST',
        mockMeasurements,
      );
    });

    it('should process array of alerts and call CMP API', async () => {
      const mockAlerts = [
        createMockScaffoldAlert({ id: 'alert-1', device_id: 'DEV-001' }),
        createMockScaffoldAlert({ id: 'alert-2', device_id: 'DEV-002' }),
      ];
      const mockMeasurements = [
        {
          category4S: 'scaffold-coupler',
          siteId: 'XPC',
          deviceSn: 'SC.DEV-001',
          pushAt: new Date().toISOString(),
          measurements: [],
        },
        {
          category4S: 'scaffold-coupler',
          siteId: 'XPC',
          deviceSn: 'SC.DEV-002',
          pushAt: new Date().toISOString(),
          measurements: [],
        },
      ];

      measurementMapper.toCmpMeasurements.mockResolvedValue(mockMeasurements);

      const message = {
        content: Buffer.from(JSON.stringify(mockAlerts)),
      };

      await service.handleMeasurementCreate(message);

      expect(measurementMapper.toCmpMeasurements).toHaveBeenCalledTimes(1);
      expect(cmpOAuthService.callApi).toHaveBeenCalledTimes(1);
      expect(cmpOAuthService.callApi).toHaveBeenCalledWith(
        '/api/v1/measurements',
        'POST',
        mockMeasurements,
      );
    });

    it('should return early if alerts array is empty', async () => {
      const message = {
        content: Buffer.from(JSON.stringify([])),
      };

      await service.handleMeasurementCreate(message);

      expect(measurementMapper.toCmpMeasurements).not.toHaveBeenCalled();
      expect(cmpOAuthService.callApi).not.toHaveBeenCalled();
    });

    it('should return early if measurements array is empty after mapping', async () => {
      const mockAlert = createMockScaffoldAlert();

      measurementMapper.toCmpMeasurements.mockResolvedValue([]);

      const message = {
        content: Buffer.from(JSON.stringify(mockAlert)),
      };

      await service.handleMeasurementCreate(message);

      expect(measurementMapper.toCmpMeasurements).toHaveBeenCalledTimes(1);
      expect(cmpOAuthService.callApi).not.toHaveBeenCalled();
    });

    it('should throw error if CMP API call fails', async () => {
      const mockAlert = createMockScaffoldAlert();
      const mockMeasurements = [
        {
          category4S: 'scaffold-coupler',
          siteId: 'XPC',
          deviceSn: 'SC.34cdb08fab3a',
          pushAt: new Date().toISOString(),
          measurements: [],
        },
      ];

      measurementMapper.toCmpMeasurements.mockResolvedValue(mockMeasurements);

      const error = new Error('API call failed');
      cmpOAuthService.callApi.mockRejectedValueOnce(error);

      const message = {
        content: Buffer.from(JSON.stringify(mockAlert)),
      };

      await expect(service.handleMeasurementCreate(message)).rejects.toThrow(
        error,
      );
      expect(measurementMapper.toCmpMeasurements).toHaveBeenCalledTimes(1);
      expect(cmpOAuthService.callApi).toHaveBeenCalledTimes(1);
    });

    it('should throw error if JSON parsing fails', async () => {
      const message = {
        content: Buffer.from('invalid json'),
      };

      await expect(service.handleMeasurementCreate(message)).rejects.toThrow();
      expect(measurementMapper.toCmpMeasurements).not.toHaveBeenCalled();
      expect(cmpOAuthService.callApi).not.toHaveBeenCalled();
    });
  });

  describe('handleAlertCreate/Update', () => {
    it('should throw error when handleAlertCreate is called', async () => {
      const message = {
        content: Buffer.from(JSON.stringify([])),
      };

      await expect(service.handleAlertCreate(message)).rejects.toThrow(
        'Not implemented for scaffold module - no alerts',
      );
    });

    it('should throw error when handleAlertUpdate is called', async () => {
      const message = {
        content: Buffer.from(JSON.stringify([])),
      };

      await expect(service.handleAlertUpdate(message)).rejects.toThrow(
        'Not implemented for scaffold module - no alerts',
      );
    });
  });

  describe('handleSoftwareCreate/Update/Delete', () => {
    it('should throw error when handleSoftwareCreate is called', async () => {
      const message = {
        content: Buffer.from(JSON.stringify([])),
      };

      await expect(service.handleSoftwareCreate(message)).rejects.toThrow(
        'Not implemented for scaffold module',
      );
    });

    it('should throw error when handleSoftwareUpdate is called', async () => {
      const message = {
        content: Buffer.from(JSON.stringify([])),
      };

      await expect(service.handleSoftwareUpdate(message)).rejects.toThrow(
        'Not implemented for scaffold module',
      );
    });

    it('should throw error when handleSoftwareDelete is called', async () => {
      const message = {
        content: Buffer.from(JSON.stringify([])),
      };

      await expect(service.handleSoftwareDelete(message)).rejects.toThrow(
        'Not implemented for scaffold module',
      );
    });
  });
});
