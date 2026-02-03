/* eslint-disable @typescript-eslint/unbound-method */
import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { MewpPushService } from '../../services/mewp-push.service';
import { McpService } from '../../../mcp/services/mcp.service';
import { MewpAlertMapper } from '../../mappers/mewp-alert.mapper';
import { MewpDeviceMapper } from '../../mappers/mewp-device.mapper';
import MewpDevice from '../../entities/mewp-device.entity';
import MewpAlert from '../../entities/mewp-alert.entity';
import {
  createMockMewpDevice,
  createMockMewpAlert,
} from '../helpers/mock-factories';
import {
  createMockMessageQueueService,
  createMockConfigService,
  createMockMcpService,
  createMockAlertMapper,
  createMockDeviceMapper,
} from '../helpers/mock-services';

describe('MewpPushService', () => {
  let service: MewpPushService;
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
        MewpPushService,
        {
          provide: McpService,
          useValue: mockMcpService,
        },
        {
          provide: MewpAlertMapper,
          useValue: mockAlertMapper,
        },
        {
          provide: MewpDeviceMapper,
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

    service = module.get<MewpPushService>(MewpPushService);
    mcpService = module.get(McpService);
    alertMapper = module.get(MewpAlertMapper);
    deviceMapper = module.get(MewpDeviceMapper);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('handleAlertCreate', () => {
    it('should process single alert and call pushAlerts', async () => {
      const mockAlert = createMockMewpAlert();

      const message = {
        content: Buffer.from(JSON.stringify([mockAlert])),
      };

      await service.handleAlertCreate(message);

      expect(mcpService.pushAlerts).toHaveBeenCalledTimes(1);
      const calledWith = mcpService.pushAlerts.mock.calls[0][0] as MewpAlert[];
      expect(calledWith).toHaveLength(1);
      expect(calledWith[0].id).toBe(mockAlert.id);
      expect(mcpService.pushAlerts).toHaveBeenCalledWith(
        expect.any(Array),
        alertMapper,
      );
    });

    it('should process multiple alerts and call pushAlerts once', async () => {
      const mockAlerts = [
        createMockMewpAlert({ id: 'alert-1' }),
        createMockMewpAlert({ id: 'alert-2' }),
      ];

      const message = {
        content: Buffer.from(JSON.stringify(mockAlerts)),
      };

      await service.handleAlertCreate(message);

      expect(mcpService.pushAlerts).toHaveBeenCalledTimes(1);
      const calledWith = mcpService.pushAlerts.mock.calls[0][0] as MewpAlert[];
      expect(calledWith).toHaveLength(2);
      expect(calledWith[0].id).toBe(mockAlerts[0].id);
      expect(calledWith[1].id).toBe(mockAlerts[1].id);
      expect(mcpService.pushAlerts).toHaveBeenCalledWith(
        expect.any(Array),
        alertMapper,
      );
    });

    it('should return early if content is empty array', async () => {
      const message = {
        content: Buffer.from(JSON.stringify([])),
      };

      await service.handleAlertCreate(message);

      expect(mcpService.pushAlerts).not.toHaveBeenCalled();
    });

    it('should handle error and log it, then throw', async () => {
      const loggerSpy = jest.spyOn(service['logger'], 'error');
      const mockAlert = createMockMewpAlert();

      const error = new Error('Push failed');
      mcpService.pushAlerts.mockRejectedValueOnce(error);

      const message = {
        content: Buffer.from(JSON.stringify([mockAlert])),
      };

      await expect(service.handleAlertCreate(message)).rejects.toThrow(
        'Push failed',
      );

      expect(mcpService.pushAlerts).toHaveBeenCalledTimes(1);
      expect(loggerSpy).toHaveBeenCalledWith(
        expect.stringContaining('Error handleAlertCreate'),
      );
    });

    it('should handle error and log it if JSON parsing fails', async () => {
      const loggerSpy = jest.spyOn(service['logger'], 'error');
      const message = {
        content: Buffer.from('invalid json'),
      };

      await expect(service.handleAlertCreate(message)).rejects.toThrow();

      expect(mcpService.pushAlerts).not.toHaveBeenCalled();
      expect(loggerSpy).toHaveBeenCalledWith(
        expect.stringContaining('Error handleAlertCreate'),
      );
    });
  });

  describe('handleAlertUpdate', () => {
    it('should process single alert and call updateAlerts', async () => {
      const mockAlert = createMockMewpAlert();

      const message = {
        content: Buffer.from(JSON.stringify([mockAlert])),
      };

      await service.handleAlertUpdate(message);

      expect(mcpService.updateAlerts).toHaveBeenCalledTimes(1);
      const calledWith = mcpService.updateAlerts.mock
        .calls[0][0] as MewpAlert[];
      expect(calledWith).toHaveLength(1);
      expect(calledWith[0].id).toBe(mockAlert.id);
      expect(mcpService.updateAlerts).toHaveBeenCalledWith(
        expect.any(Array),
        alertMapper,
      );
    });

    it('should process multiple alerts and call updateAlerts once', async () => {
      const mockAlerts = [
        createMockMewpAlert({ id: 'alert-1' }),
        createMockMewpAlert({ id: 'alert-2' }),
      ];

      const message = {
        content: Buffer.from(JSON.stringify(mockAlerts)),
      };

      await service.handleAlertUpdate(message);

      expect(mcpService.updateAlerts).toHaveBeenCalledTimes(1);
      const calledWith = mcpService.updateAlerts.mock
        .calls[0][0] as MewpAlert[];
      expect(calledWith).toHaveLength(2);
      expect(calledWith[0].id).toBe(mockAlerts[0].id);
      expect(calledWith[1].id).toBe(mockAlerts[1].id);
      expect(mcpService.updateAlerts).toHaveBeenCalledWith(
        expect.any(Array),
        alertMapper,
      );
    });

    it('should return early if content is empty array', async () => {
      const message = {
        content: Buffer.from(JSON.stringify([])),
      };

      await service.handleAlertUpdate(message);

      expect(mcpService.updateAlerts).not.toHaveBeenCalled();
    });

    it('should handle error and log it, then throw', async () => {
      const loggerSpy = jest.spyOn(service['logger'], 'error');
      const mockAlert = createMockMewpAlert();

      const error = new Error('Update failed');
      mcpService.updateAlerts.mockRejectedValueOnce(error);

      const message = {
        content: Buffer.from(JSON.stringify([mockAlert])),
      };

      await expect(service.handleAlertUpdate(message)).rejects.toThrow(
        'Update failed',
      );

      expect(mcpService.updateAlerts).toHaveBeenCalledTimes(1);
      expect(loggerSpy).toHaveBeenCalledWith(
        expect.stringContaining('Error handleAlertUpdate'),
      );
    });
  });

  describe('handleDeviceCreate', () => {
    it('should process single device and call pushDevices', async () => {
      const mockDevice = createMockMewpDevice();

      const message = {
        content: Buffer.from(JSON.stringify([mockDevice])),
      };

      await service.handleDeviceCreate(message);

      expect(mcpService.pushDevices).toHaveBeenCalledTimes(1);
      const calledWith = mcpService.pushDevices.mock
        .calls[0][0] as MewpDevice[];
      expect(calledWith).toHaveLength(1);
      expect(calledWith[0].id).toBe(mockDevice.id);
      expect(mcpService.pushDevices).toHaveBeenCalledWith(
        expect.any(Array),
        deviceMapper,
      );
    });

    it('should process multiple devices and call pushDevices once', async () => {
      const mockDevices = [
        createMockMewpDevice({ id: 'device-1' }),
        createMockMewpDevice({ id: 'device-2' }),
      ];

      const message = {
        content: Buffer.from(JSON.stringify(mockDevices)),
      };

      await service.handleDeviceCreate(message);

      expect(mcpService.pushDevices).toHaveBeenCalledTimes(1);
      const calledWith = mcpService.pushDevices.mock
        .calls[0][0] as MewpDevice[];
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

    it('should handle error and log it, then throw', async () => {
      const loggerSpy = jest.spyOn(service['logger'], 'error');
      const mockDevice = createMockMewpDevice();

      const error = new Error('Push failed');
      mcpService.pushDevices.mockRejectedValueOnce(error);

      const message = {
        content: Buffer.from(JSON.stringify([mockDevice])),
      };

      await expect(service.handleDeviceCreate(message)).rejects.toThrow(
        'Push failed',
      );

      expect(mcpService.pushDevices).toHaveBeenCalledTimes(1);
      expect(loggerSpy).toHaveBeenCalledWith(
        expect.stringContaining('Error handleDeviceCreate'),
      );
    });
  });

  describe('handleDeviceUpdate', () => {
    it('should process single device and call updateDevices', async () => {
      const mockDevice = createMockMewpDevice({
        name: 'Updated Device',
      });

      const message = {
        content: Buffer.from(JSON.stringify([mockDevice])),
      };

      await service.handleDeviceUpdate(message);

      expect(mcpService.updateDevices).toHaveBeenCalledTimes(1);
      const calledWith = mcpService.updateDevices.mock
        .calls[0][0] as MewpDevice[];
      expect(calledWith).toHaveLength(1);
      expect(calledWith[0].id).toBe(mockDevice.id);
      expect(mcpService.updateDevices).toHaveBeenCalledWith(
        expect.any(Array),
        deviceMapper,
      );
    });

    it('should process multiple devices and call updateDevices once', async () => {
      const mockDevices = [
        createMockMewpDevice({ id: 'device-1' }),
        createMockMewpDevice({ id: 'device-2' }),
      ];

      const message = {
        content: Buffer.from(JSON.stringify(mockDevices)),
      };

      await service.handleDeviceUpdate(message);

      expect(mcpService.updateDevices).toHaveBeenCalledTimes(1);
      const calledWith = mcpService.updateDevices.mock
        .calls[0][0] as MewpDevice[];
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

    it('should handle error and log it, then throw', async () => {
      const loggerSpy = jest.spyOn(service['logger'], 'error');
      const mockDevice = createMockMewpDevice();

      const error = new Error('Update failed');
      mcpService.updateDevices.mockRejectedValueOnce(error);

      const message = {
        content: Buffer.from(JSON.stringify([mockDevice])),
      };

      await expect(service.handleDeviceUpdate(message)).rejects.toThrow(
        'Update failed',
      );

      expect(mcpService.updateDevices).toHaveBeenCalledTimes(1);
      expect(loggerSpy).toHaveBeenCalledWith(
        expect.stringContaining('Error handleDeviceUpdate'),
      );
    });
  });

  describe('handleDeviceDelete', () => {
    it('should process single device and call deleteDevices', async () => {
      const mockDevice = createMockMewpDevice();

      const message = {
        content: Buffer.from(JSON.stringify([mockDevice])),
      };

      await service.handleDeviceDelete(message);

      expect(mcpService.deleteDevices).toHaveBeenCalledTimes(1);
      const calledWith = mcpService.deleteDevices.mock
        .calls[0][0] as MewpDevice[];
      expect(calledWith).toHaveLength(1);
      expect(calledWith[0].id).toBe(mockDevice.id);
      expect(mcpService.deleteDevices).toHaveBeenCalledWith(
        expect.any(Array),
        deviceMapper,
      );
    });

    it('should process multiple devices and call deleteDevices once', async () => {
      const mockDevices = [
        createMockMewpDevice({ id: 'device-1' }),
        createMockMewpDevice({ id: 'device-2' }),
      ];

      const message = {
        content: Buffer.from(JSON.stringify(mockDevices)),
      };

      await service.handleDeviceDelete(message);

      expect(mcpService.deleteDevices).toHaveBeenCalledTimes(1);
      const calledWith = mcpService.deleteDevices.mock
        .calls[0][0] as MewpDevice[];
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

    it('should handle error and log it, then throw', async () => {
      const loggerSpy = jest.spyOn(service['logger'], 'error');
      const mockDevice = createMockMewpDevice();

      const error = new Error('Delete failed');
      mcpService.deleteDevices.mockRejectedValueOnce(error);

      const message = {
        content: Buffer.from(JSON.stringify([mockDevice])),
      };

      await expect(service.handleDeviceDelete(message)).rejects.toThrow(
        'Delete failed',
      );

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
        'Not implemented for MEWP module',
      );
    });

    it('should throw error when handleSoftwareUpdate is called', async () => {
      const message = {
        content: Buffer.from(JSON.stringify([])),
      };

      await expect(service.handleSoftwareUpdate(message)).rejects.toThrow(
        'Not implemented for MEWP module',
      );
    });

    it('should throw error when handleSoftwareDelete is called', async () => {
      const message = {
        content: Buffer.from(JSON.stringify([])),
      };

      await expect(service.handleSoftwareDelete(message)).rejects.toThrow(
        'Not implemented for MEWP module',
      );
    });
  });

  describe('handleMeasurementCreate', () => {
    it('should throw error when handleMeasurementCreate is called', async () => {
      const message = {
        content: Buffer.from(JSON.stringify([])),
      };

      await expect(service.handleMeasurementCreate(message)).rejects.toThrow(
        'Not implemented for MEWP module - no measurements',
      );
    });
  });
});
