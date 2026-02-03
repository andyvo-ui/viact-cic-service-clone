/* eslint-disable @typescript-eslint/unbound-method */
import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { SmartGatePushService } from '../../services/smart-gate-push.service';
import { McpService } from '../../../mcp/services/mcp.service';
import { SmartGateAlertMapper } from '../../mappers/smart-gate-alert.mapper';
import { SmartGateDeviceMapper } from '../../mappers/smart-gate-device.mapper';
import { ISmartGateDevice } from '../../entities/smart-gate-device.entity';
import { ISmartGateEventLog } from '../../entities/smart-gate-event-log.entity';
import {
  createMockSmartGateDevice,
  createMockSmartGateEventLog,
} from '../helpers/mock-factories';
import {
  createMockMessageQueueService,
  createMockConfigService,
  createMockMcpService,
  createMockAlertMapper,
  createMockDeviceMapper,
} from '../helpers/mock-services';

describe('SmartGatePushService', () => {
  let service: SmartGatePushService;
  let mcpService: ReturnType<typeof createMockMcpService>;
  let alertMapper: ReturnType<typeof createMockAlertMapper>;
  let deviceMapper: ReturnType<typeof createMockDeviceMapper>;

  const mockMessageQueueService = createMockMessageQueueService();
  const mockConfigService = createMockConfigService();

  beforeEach(async () => {
    const mockMcpService = createMockMcpService();
    const mockAlertMapper = createMockAlertMapper();
    const mockDeviceMapper = createMockDeviceMapper();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SmartGatePushService,
        {
          provide: McpService,
          useValue: mockMcpService,
        },
        {
          provide: SmartGateAlertMapper,
          useValue: mockAlertMapper,
        },
        {
          provide: SmartGateDeviceMapper,
          useValue: mockDeviceMapper,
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

    service = module.get<SmartGatePushService>(SmartGatePushService);
    mcpService = module.get(McpService);
    alertMapper = module.get(SmartGateAlertMapper);
    deviceMapper = module.get(SmartGateDeviceMapper);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('handleAlertCreate', () => {
    it('should process single event log and call pushAlerts', async () => {
      const mockEventLog = createMockSmartGateEventLog();

      const message = {
        content: Buffer.from(JSON.stringify([mockEventLog])),
        fields: {},
        properties: {},
      };

      await service.handleAlertCreate(message);

      expect(mcpService.pushAlerts).toHaveBeenCalledTimes(1);
      const calledWith = mcpService.pushAlerts.mock
        .calls[0][0] as ISmartGateEventLog[];
      expect(calledWith).toHaveLength(1);
      expect(calledWith[0].id).toBe(mockEventLog.id);
      expect(mcpService.pushAlerts).toHaveBeenCalledWith(
        expect.any(Array),
        alertMapper,
      );
    });

    it('should process multiple event logs and call pushAlerts once', async () => {
      const mockEventLogs = [
        createMockSmartGateEventLog({ id: 'event-1' }),
        createMockSmartGateEventLog({ id: 'event-2' }),
      ];

      const message = {
        content: Buffer.from(JSON.stringify(mockEventLogs)),
        fields: {},
        properties: {},
      };

      await service.handleAlertCreate(message);

      expect(mcpService.pushAlerts).toHaveBeenCalledTimes(1);
      const calledWith = mcpService.pushAlerts.mock
        .calls[0][0] as ISmartGateEventLog[];
      expect(calledWith).toHaveLength(2);
      expect(calledWith[0].id).toBe(mockEventLogs[0].id);
      expect(calledWith[1].id).toBe(mockEventLogs[1].id);
      expect(mcpService.pushAlerts).toHaveBeenCalledWith(
        expect.any(Array),
        alertMapper,
      );
    });

    it('should return early if content is empty array', async () => {
      const message = {
        content: Buffer.from(JSON.stringify([])),
        fields: {},
        properties: {},
      };

      await service.handleAlertCreate(message);

      expect(mcpService.pushAlerts).not.toHaveBeenCalled();
    });

    it('should handle error and log it', async () => {
      const loggerSpy = jest.spyOn(service['logger'], 'error');
      const mockEventLog = createMockSmartGateEventLog();

      const error = new Error('Push failed');
      mcpService.pushAlerts.mockRejectedValueOnce(error);

      const message = {
        content: Buffer.from(JSON.stringify([mockEventLog])),
        fields: {},
        properties: {},
      };

      await service.handleAlertCreate(message);

      expect(mcpService.pushAlerts).toHaveBeenCalledTimes(1);
      expect(loggerSpy).toHaveBeenCalledWith(
        expect.stringContaining('Error handleAlertPush'),
      );
    });

    it('should handle error and log it if JSON parsing fails', async () => {
      const loggerSpy = jest.spyOn(service['logger'], 'error');
      const message = {
        content: Buffer.from('invalid json'),
        fields: {},
        properties: {},
      };

      await service.handleAlertCreate(message);

      expect(mcpService.pushAlerts).not.toHaveBeenCalled();
      expect(loggerSpy).toHaveBeenCalledWith(
        expect.stringContaining('Error handleAlertPush'),
      );
    });
  });

  describe('handleAlertUpdate', () => {
    it('should process single event log and call updateAlerts', async () => {
      const mockEventLog = createMockSmartGateEventLog();

      const message = {
        content: Buffer.from(JSON.stringify([mockEventLog])),
        fields: {},
        properties: {},
      };

      await service.handleAlertUpdate(message);

      expect(mcpService.updateAlerts).toHaveBeenCalledTimes(1);
      const calledWith = mcpService.updateAlerts.mock
        .calls[0][0] as ISmartGateEventLog[];
      expect(calledWith).toHaveLength(1);
      expect(calledWith[0].id).toBe(mockEventLog.id);
      expect(mcpService.updateAlerts).toHaveBeenCalledWith(
        expect.any(Array),
        alertMapper,
      );
    });

    it('should process multiple event logs and call updateAlerts once', async () => {
      const mockEventLogs = [
        createMockSmartGateEventLog({ id: 'event-1' }),
        createMockSmartGateEventLog({ id: 'event-2' }),
      ];

      const message = {
        content: Buffer.from(JSON.stringify(mockEventLogs)),
        fields: {},
        properties: {},
      };

      await service.handleAlertUpdate(message);

      expect(mcpService.updateAlerts).toHaveBeenCalledTimes(1);
      const calledWith = mcpService.updateAlerts.mock
        .calls[0][0] as ISmartGateEventLog[];
      expect(calledWith).toHaveLength(2);
      expect(calledWith[0].id).toBe(mockEventLogs[0].id);
      expect(calledWith[1].id).toBe(mockEventLogs[1].id);
      expect(mcpService.updateAlerts).toHaveBeenCalledWith(
        expect.any(Array),
        alertMapper,
      );
    });

    it('should return early if content is empty array', async () => {
      const message = {
        content: Buffer.from(JSON.stringify([])),
        fields: {},
        properties: {},
      };

      await service.handleAlertUpdate(message);

      expect(mcpService.updateAlerts).not.toHaveBeenCalled();
    });

    it('should handle error and log it', async () => {
      const loggerSpy = jest.spyOn(service['logger'], 'error');
      const mockEventLog = createMockSmartGateEventLog();

      const error = new Error('Update failed');
      mcpService.updateAlerts.mockRejectedValueOnce(error);

      const message = {
        content: Buffer.from(JSON.stringify([mockEventLog])),
        fields: {},
        properties: {},
      };

      await service.handleAlertUpdate(message);

      expect(mcpService.updateAlerts).toHaveBeenCalledTimes(1);
      expect(loggerSpy).toHaveBeenCalledWith(
        expect.stringContaining('Error handleAlertEdit'),
      );
    });
  });

  describe('handleDeviceCreate', () => {
    it('should process single device and call pushDevices', async () => {
      const mockDevice = createMockSmartGateDevice();

      const message = {
        content: Buffer.from(JSON.stringify([mockDevice])),
        fields: {},
        properties: {},
      };

      await service.handleDeviceCreate(message);

      expect(mcpService.pushDevices).toHaveBeenCalledTimes(1);
      const calledWith = mcpService.pushDevices.mock
        .calls[0][0] as ISmartGateDevice[];
      expect(calledWith).toHaveLength(1);
      expect(calledWith[0].id).toBe(mockDevice.id);
      expect(mcpService.pushDevices).toHaveBeenCalledWith(
        expect.any(Array),
        deviceMapper,
      );
    });

    it('should process multiple devices and call pushDevices once', async () => {
      const mockDevices = [
        createMockSmartGateDevice({ id: 'device-1' }),
        createMockSmartGateDevice({ id: 'device-2' }),
      ];

      const message = {
        content: Buffer.from(JSON.stringify(mockDevices)),
        fields: {},
        properties: {},
      };

      await service.handleDeviceCreate(message);

      expect(mcpService.pushDevices).toHaveBeenCalledTimes(1);
      const calledWith = mcpService.pushDevices.mock
        .calls[0][0] as ISmartGateDevice[];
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
        fields: {},
        properties: {},
      };

      await service.handleDeviceCreate(message);

      expect(mcpService.pushDevices).not.toHaveBeenCalled();
    });

    it('should handle error and log it', async () => {
      const loggerSpy = jest.spyOn(service['logger'], 'error');
      const mockDevice = createMockSmartGateDevice();

      const error = new Error('Push failed');
      mcpService.pushDevices.mockRejectedValueOnce(error);

      const message = {
        content: Buffer.from(JSON.stringify([mockDevice])),
        fields: {},
        properties: {},
      };

      await service.handleDeviceCreate(message);

      expect(mcpService.pushDevices).toHaveBeenCalledTimes(1);
      expect(loggerSpy).toHaveBeenCalledWith(
        expect.stringContaining('Error handleDeviceCreate'),
      );
    });
  });

  describe('handleDeviceUpdate', () => {
    it('should process single device and call updateDevices', async () => {
      const mockDevice = createMockSmartGateDevice({
        name: 'Updated Device',
      });

      const message = {
        content: Buffer.from(JSON.stringify([mockDevice])),
        fields: {},
        properties: {},
      };

      await service.handleDeviceUpdate(message);

      expect(mcpService.updateDevices).toHaveBeenCalledTimes(1);
      const calledWith = mcpService.updateDevices.mock
        .calls[0][0] as ISmartGateDevice[];
      expect(calledWith).toHaveLength(1);
      expect(calledWith[0].id).toBe(mockDevice.id);
      expect(mcpService.updateDevices).toHaveBeenCalledWith(
        expect.any(Array),
        deviceMapper,
      );
    });

    it('should process multiple devices and call updateDevices once', async () => {
      const mockDevices = [
        createMockSmartGateDevice({ id: 'device-1' }),
        createMockSmartGateDevice({ id: 'device-2' }),
      ];

      const message = {
        content: Buffer.from(JSON.stringify(mockDevices)),
        fields: {},
        properties: {},
      };

      await service.handleDeviceUpdate(message);

      expect(mcpService.updateDevices).toHaveBeenCalledTimes(1);
      const calledWith = mcpService.updateDevices.mock
        .calls[0][0] as ISmartGateDevice[];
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
        fields: {},
        properties: {},
      };

      await service.handleDeviceUpdate(message);

      expect(mcpService.updateDevices).not.toHaveBeenCalled();
    });

    it('should handle error and log it', async () => {
      const loggerSpy = jest.spyOn(service['logger'], 'error');
      const mockDevice = createMockSmartGateDevice();

      const error = new Error('Update failed');
      mcpService.updateDevices.mockRejectedValueOnce(error);

      const message = {
        content: Buffer.from(JSON.stringify([mockDevice])),
        fields: {},
        properties: {},
      };

      await service.handleDeviceUpdate(message);

      expect(mcpService.updateDevices).toHaveBeenCalledTimes(1);
      expect(loggerSpy).toHaveBeenCalledWith(
        expect.stringContaining('Error handleDeviceUpdate'),
      );
    });
  });

  describe('handleDeviceDelete', () => {
    it('should process single device and call deleteDevices', async () => {
      const mockDevice = createMockSmartGateDevice();

      const message = {
        content: Buffer.from(JSON.stringify([mockDevice])),
        fields: {},
        properties: {},
      };

      await service.handleDeviceDelete(message);

      expect(mcpService.deleteDevices).toHaveBeenCalledTimes(1);
      const calledWith = mcpService.deleteDevices.mock
        .calls[0][0] as ISmartGateDevice[];
      expect(calledWith).toHaveLength(1);
      expect(calledWith[0].id).toBe(mockDevice.id);
      expect(mcpService.deleteDevices).toHaveBeenCalledWith(
        expect.any(Array),
        deviceMapper,
      );
    });

    it('should process multiple devices and call deleteDevices once', async () => {
      const mockDevices = [
        createMockSmartGateDevice({ id: 'device-1' }),
        createMockSmartGateDevice({ id: 'device-2' }),
      ];

      const message = {
        content: Buffer.from(JSON.stringify(mockDevices)),
        fields: {},
        properties: {},
      };

      await service.handleDeviceDelete(message);

      expect(mcpService.deleteDevices).toHaveBeenCalledTimes(1);
      const calledWith = mcpService.deleteDevices.mock
        .calls[0][0] as ISmartGateDevice[];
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
        fields: {},
        properties: {},
      };

      await service.handleDeviceDelete(message);

      expect(mcpService.deleteDevices).not.toHaveBeenCalled();
    });

    it('should handle error and log it', async () => {
      const loggerSpy = jest.spyOn(service['logger'], 'error');
      const mockDevice = createMockSmartGateDevice();

      const error = new Error('Delete failed');
      mcpService.deleteDevices.mockRejectedValueOnce(error);

      const message = {
        content: Buffer.from(JSON.stringify([mockDevice])),
        fields: {},
        properties: {},
      };

      await service.handleDeviceDelete(message);

      expect(mcpService.deleteDevices).toHaveBeenCalledTimes(1);
      expect(loggerSpy).toHaveBeenCalledWith(
        expect.stringContaining('Error handleDeviceDelete'),
      );
    });
  });

  describe('handleSoftwareCreate/Update/Delete', () => {
    it('should throw error when handleSoftwareCreate is called', async () => {
      const message = {
        content: Buffer.from(JSON.stringify([])),
      };

      await expect(service.handleSoftwareCreate(message)).rejects.toThrow(
        'Not implemented for smart gate module',
      );
    });

    it('should throw error when handleSoftwareUpdate is called', async () => {
      const message = {
        content: Buffer.from(JSON.stringify([])),
      };

      await expect(service.handleSoftwareUpdate(message)).rejects.toThrow(
        'Not implemented for smart gate module',
      );
    });

    it('should throw error when handleSoftwareDelete is called', async () => {
      const message = {
        content: Buffer.from(JSON.stringify([])),
      };

      await expect(service.handleSoftwareDelete(message)).rejects.toThrow(
        'Not implemented for smart gate module',
      );
    });
  });
});
