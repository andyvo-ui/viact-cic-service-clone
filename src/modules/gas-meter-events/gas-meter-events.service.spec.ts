/* eslint-disable @typescript-eslint/unbound-method */
import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException, BadRequestException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { GasMeterEventsService } from './gas-meter-events.service';
import { ClickHouseService } from '../clickhouse/clickhouse.service';
import { ClickHouseDateTimeService } from '../../common/services/clickhouse-datetime.service';
import { CreateGasMeterEventDto } from './dto/create-gas-meter-event.dto';
import { UpdateGasMeterEventDto } from './dto/update-gas-meter-event.dto';
import { QueryGasMeterEventDto } from './dto/query-gas-meter-event.dto';
import { LatestGasMeterEvent } from './entities/latest-gas-meter-event.interface';

describe('GasMeterEventsService', () => {
  let service: GasMeterEventsService;
  let clickhouseService: jest.Mocked<ClickHouseService>;
  let clickHouseDateTimeService: jest.Mocked<ClickHouseDateTimeService>;

  const mockEvent: LatestGasMeterEvent = {
    id: 'event-123',
    date_last_seen_utc: '2025-01-17 10:30:00',
    sn: 'SN123456',
    company_code: 'COMP001',
    h2s_reading: 0.5,
    co_reading: 10.2,
    o2_reading: 20.5,
    lel_reading: 5.0,
    ch4_reading: 2.5,
    co2_reading: 400.0,
    pm25_reading: 15.0,
    temperature_reading: 25.5,
    ch2o_reading: 0,
    humidity_reading: 60,
    so2_reading: 0.05,
    offline_reading: null,
    lel_m_reading: null,
  };

  beforeEach(async () => {
    const mockClickHouseService = {
      query: jest.fn(),
      insert: jest.fn(),
      command: jest.fn(),
    };

    const mockClickHouseDateTimeService = {
      convertToClickHouseDateTime: jest.fn((date: string) => {
        // Simple mock: return formatted date
        return date.replace('T', ' ').replace('Z', '');
      }),
    };

    const mockConfigService = {
      get: jest.fn((key: string, defaultValue?: string) => {
        if (key === 'clickhouse.database') {
          return 'iot_raw_data';
        }
        return defaultValue;
      }),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        GasMeterEventsService,
        {
          provide: ClickHouseService,
          useValue: mockClickHouseService,
        },
        {
          provide: ClickHouseDateTimeService,
          useValue: mockClickHouseDateTimeService,
        },
        {
          provide: ConfigService,
          useValue: mockConfigService,
        },
      ],
    }).compile();

    service = module.get<GasMeterEventsService>(GasMeterEventsService);
    clickhouseService = module.get(ClickHouseService);
    clickHouseDateTimeService = module.get(ClickHouseDateTimeService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('findAll', () => {
    it('should return paginated gas meter events', async () => {
      const query: QueryGasMeterEventDto = {
        pageNum: 1,
        pageSize: 10,
      };

      clickhouseService.query
        .mockResolvedValueOnce([{ total: 1 }]) // count query
        .mockResolvedValueOnce([mockEvent]); // data query

      const result = await service.findAll(query);

      expect(result).toEqual({
        list: [mockEvent],
        totalCount: 1,
        pageNum: 1,
        pageSize: 10,
      });
      expect(clickhouseService.query).toHaveBeenCalledTimes(2);
    });

    it('should filter by serial number', async () => {
      const query: QueryGasMeterEventDto = {
        pageNum: 1,
        pageSize: 10,
        sn: 'SN123456',
      };

      clickhouseService.query
        .mockResolvedValueOnce([{ total: 1 }])
        .mockResolvedValueOnce([mockEvent]);

      await service.findAll(query);

      expect(clickhouseService.query).toHaveBeenCalledWith(
        expect.stringContaining('sn = {sn:String}'),
        expect.objectContaining({ sn: 'SN123456' }),
      );
    });

    it('should filter by company code', async () => {
      const query: QueryGasMeterEventDto = {
        pageNum: 1,
        pageSize: 10,
        company_code: 'COMP001',
      };

      clickhouseService.query
        .mockResolvedValueOnce([{ total: 1 }])
        .mockResolvedValueOnce([mockEvent]);

      await service.findAll(query);

      expect(clickhouseService.query).toHaveBeenCalledWith(
        expect.stringContaining('company_code = {company_code:String}'),
        expect.objectContaining({ company_code: 'COMP001' }),
      );
    });

    it('should filter by time range', async () => {
      const query: QueryGasMeterEventDto = {
        pageNum: 1,
        pageSize: 10,
        startTime: '2025-01-01T00:00:00Z',
        endTime: '2025-01-31T23:59:59Z',
      };

      clickhouseService.query
        .mockResolvedValueOnce([{ total: 1 }])
        .mockResolvedValueOnce([mockEvent]);

      await service.findAll(query);

      expect(
        clickHouseDateTimeService.convertToClickHouseDateTime,
      ).toHaveBeenCalledWith('2025-01-01T00:00:00Z');
      expect(
        clickHouseDateTimeService.convertToClickHouseDateTime,
      ).toHaveBeenCalledWith('2025-01-31T23:59:59Z');
    });

    it('should calculate correct offset for page 2', async () => {
      const query: QueryGasMeterEventDto = {
        pageNum: 2,
        pageSize: 10,
      };

      clickhouseService.query
        .mockResolvedValueOnce([{ total: 15 }])
        .mockResolvedValueOnce([mockEvent]);

      const result = await service.findAll(query);

      expect(result.pageNum).toBe(2);
      expect(clickhouseService.query).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({ offset: 10 }),
      );
    });

    it('should filter with combined filters (sn + company_code + time range)', async () => {
      const query: QueryGasMeterEventDto = {
        pageNum: 1,
        pageSize: 10,
        sn: 'SN123456',
        company_code: 'COMP001',
        startTime: '2025-01-01T00:00:00Z',
        endTime: '2025-01-31T23:59:59Z',
      };

      clickhouseService.query
        .mockResolvedValueOnce([{ total: 1 }])
        .mockResolvedValueOnce([mockEvent]);

      await service.findAll(query);

      expect(clickhouseService.query).toHaveBeenCalledWith(
        expect.stringContaining('sn = {sn:String}'),
        expect.objectContaining({
          sn: 'SN123456',
          company_code: 'COMP001',
        }),
      );
      expect(
        clickHouseDateTimeService.convertToClickHouseDateTime,
      ).toHaveBeenCalledTimes(2);
    });

    it('should handle edge case with pageNum = 0 (defaults to 1)', async () => {
      const query: QueryGasMeterEventDto = {
        pageNum: 0,
        pageSize: 10,
      };

      clickhouseService.query
        .mockResolvedValueOnce([{ total: 1 }])
        .mockResolvedValueOnce([mockEvent]);

      const result = await service.findAll(query);

      // Service uses `query.pageNum || 1`, so 0 becomes 1
      expect(result.pageNum).toBe(1);
      expect(clickhouseService.query).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({ offset: 0 }), // (1 - 1) * 10 = 0
      );
    });

    it('should handle edge case with pageSize = 0 (defaults to 10)', async () => {
      const query: QueryGasMeterEventDto = {
        pageNum: 1,
        pageSize: 0,
      };

      clickhouseService.query
        .mockResolvedValueOnce([{ total: 1 }])
        .mockResolvedValueOnce([mockEvent]);

      const result = await service.findAll(query);

      // Service uses `query.pageSize || 10`, so 0 becomes 10
      expect(result.pageSize).toBe(10);
      expect(clickhouseService.query).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({ limit: 10 }),
      );
    });
  });

  describe('findOne', () => {
    it('should return a gas meter event by id', async () => {
      clickhouseService.query.mockResolvedValue([mockEvent]);

      const result = await service.findOne('event-123');

      expect(result).toEqual(mockEvent);
      expect(clickhouseService.query).toHaveBeenCalledWith(
        expect.stringContaining('WHERE id = {id:String}'),
        { id: 'event-123' },
      );
    });

    it('should throw NotFoundException if event not found', async () => {
      clickhouseService.query.mockResolvedValue([]);

      await expect(service.findOne('non-existent')).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('create', () => {
    it('should create a new gas meter event', async () => {
      const createDto: CreateGasMeterEventDto = {
        id: 'event-123',
        date_last_seen_utc: '2025-01-17T10:30:00Z',
        sn: 'SN123456',
        company_code: 'COMP001',
        h2s_reading: 0.5,
        co_reading: 10.2,
        o2_reading: 20.5,
        lel_reading: 5.0,
        ch4_reading: 2.5,
        co2_reading: 400.0,
        pm25_reading: 15.0,
        temperature_reading: 25.5,
        ch2o_reading: 0,
        humidity_reading: 60,
        so2_reading: 0.05,
      };

      clickhouseService.insert.mockResolvedValue(undefined);
      clickHouseDateTimeService.convertToClickHouseDateTime.mockReturnValue(
        '2025-01-17 10:30:00',
      );

      const result = await service.create(createDto);

      expect(result.id).toBe(createDto.id);
      expect(result.sn).toBe(createDto.sn);
      expect(clickhouseService.insert).toHaveBeenCalled();
      expect(
        clickHouseDateTimeService.convertToClickHouseDateTime,
      ).toHaveBeenCalledWith(createDto.date_last_seen_utc);
    });

    it('should handle null optional readings', async () => {
      const createDto: CreateGasMeterEventDto = {
        id: 'event-123',
        date_last_seen_utc: '2025-01-17T10:30:00Z',
        sn: 'SN123456',
        company_code: 'COMP001',
      };

      clickhouseService.insert.mockResolvedValue(undefined);
      clickHouseDateTimeService.convertToClickHouseDateTime.mockReturnValue(
        '2025-01-17 10:30:00',
      );

      const result = await service.create(createDto);

      expect(result.h2s_reading).toBeNull();
      expect(result.co_reading).toBeNull();
      expect(clickhouseService.insert).toHaveBeenCalled();
    });

    it('should throw BadRequestException on create error', async () => {
      const createDto: CreateGasMeterEventDto = {
        id: 'event-123',
        date_last_seen_utc: '2025-01-17T10:30:00Z',
        sn: 'SN123456',
        company_code: 'COMP001',
      };

      clickhouseService.insert.mockRejectedValue(new Error('Database error'));
      clickHouseDateTimeService.convertToClickHouseDateTime.mockReturnValue(
        '2025-01-17 10:30:00',
      );

      await expect(service.create(createDto)).rejects.toThrow(
        BadRequestException,
      );
    });
  });

  describe('update', () => {
    it('should update a gas meter event', async () => {
      const updateDto: UpdateGasMeterEventDto = {
        h2s_reading: 1.0,
        co_reading: 15.0,
      };

      clickhouseService.query
        .mockResolvedValueOnce([mockEvent]) // findOne check
        .mockResolvedValueOnce([{ ...mockEvent, ...updateDto }]); // findOne after update
      clickhouseService.command.mockResolvedValue(undefined);

      const result = await service.update('event-123', updateDto);

      expect(clickhouseService.command).toHaveBeenCalledWith(
        expect.stringContaining('ALTER TABLE'),
        expect.objectContaining({
          id: 'event-123',
          h2s_reading: 1.0,
          co_reading: 15.0,
        }),
      );
      expect(result.h2s_reading).toBe(1.0);
    });

    it('should update multiple fields at once', async () => {
      const updateDto: UpdateGasMeterEventDto = {
        h2s_reading: 1.0,
        co_reading: 15.0,
        o2_reading: 21.0,
        temperature_reading: 30.0,
        sn: 'SN789012',
        company_code: 'COMP002',
      };

      const updatedEvent = { ...mockEvent, ...updateDto };
      clickhouseService.query
        .mockResolvedValueOnce([mockEvent])
        .mockResolvedValueOnce([updatedEvent]);
      clickhouseService.command.mockResolvedValue(undefined);

      const result = await service.update('event-123', updateDto);

      expect(clickhouseService.command).toHaveBeenCalledWith(
        expect.stringContaining('ALTER TABLE'),
        expect.objectContaining({
          id: 'event-123',
          h2s_reading: 1.0,
          co_reading: 15.0,
          o2_reading: 21.0,
          temperature_reading: 30.0,
          sn: 'SN789012',
          company_code: 'COMP002',
        }),
      );
      expect(result.h2s_reading).toBe(1.0);
      expect(result.co_reading).toBe(15.0);
      expect(result.o2_reading).toBe(21.0);
      expect(result.temperature_reading).toBe(30.0);
      expect(result.sn).toBe('SN789012');
      expect(result.company_code).toBe('COMP002');
    });

    it('should update date_last_seen_utc with conversion', async () => {
      const updateDto: UpdateGasMeterEventDto = {
        date_last_seen_utc: '2025-01-18T12:00:00Z',
      };

      clickhouseService.query
        .mockResolvedValueOnce([mockEvent])
        .mockResolvedValueOnce([mockEvent]);
      clickhouseService.command.mockResolvedValue(undefined);
      clickHouseDateTimeService.convertToClickHouseDateTime.mockReturnValue(
        '2025-01-18 12:00:00',
      );

      await service.update('event-123', updateDto);

      expect(
        clickHouseDateTimeService.convertToClickHouseDateTime,
      ).toHaveBeenCalledWith('2025-01-18T12:00:00Z');
    });

    it('should return existing event if no fields to update', async () => {
      const updateDto: UpdateGasMeterEventDto = {};

      // Mock findOne (called twice: once for check, once for return)
      clickhouseService.query.mockResolvedValue([mockEvent]);

      const result = await service.update('event-123', updateDto);

      expect(result).toEqual(mockEvent);
      expect(clickhouseService.command).not.toHaveBeenCalled();
      // findOne should be called twice: once for existence check, once for return
      expect(clickhouseService.query).toHaveBeenCalledTimes(2);
    });

    it('should throw NotFoundException if event not found', async () => {
      const updateDto: UpdateGasMeterEventDto = {
        h2s_reading: 1.0,
      };

      clickhouseService.query.mockResolvedValue([]);

      await expect(service.update('non-existent', updateDto)).rejects.toThrow(
        NotFoundException,
      );
    });

    it('should throw BadRequestException on update error', async () => {
      const updateDto: UpdateGasMeterEventDto = {
        h2s_reading: 1.0,
      };

      clickhouseService.query
        .mockResolvedValueOnce([mockEvent]) // findOne check
        .mockResolvedValueOnce([mockEvent]); // findOne after update (won't be called due to error)
      clickhouseService.command.mockRejectedValue(new Error('Database error'));

      await expect(service.update('event-123', updateDto)).rejects.toThrow(
        BadRequestException,
      );
    });
  });

  describe('remove', () => {
    it('should remove a gas meter event', async () => {
      clickhouseService.query.mockResolvedValueOnce([mockEvent]);
      clickhouseService.command.mockResolvedValue(undefined);

      await service.remove('event-123');

      expect(clickhouseService.command).toHaveBeenCalledWith(
        expect.stringContaining('ALTER TABLE'),
        { id: 'event-123' },
      );
    });

    it('should throw NotFoundException if event not found', async () => {
      clickhouseService.query.mockResolvedValue([]);

      await expect(service.remove('non-existent')).rejects.toThrow(
        NotFoundException,
      );
    });

    it('should throw BadRequestException on delete error', async () => {
      clickhouseService.query.mockResolvedValueOnce([mockEvent]);
      clickhouseService.command.mockRejectedValue(new Error('Database error'));

      await expect(service.remove('event-123')).rejects.toThrow(
        BadRequestException,
      );
    });
  });
});
