import {
  Injectable,
  NotFoundException,
  Logger,
  BadRequestException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ClickHouseService } from '../clickhouse/clickhouse.service';
import { ClickHouseDateTimeService } from '../../common/services/clickhouse-datetime.service';
import { LatestGasMeterEvent } from './entities/latest-gas-meter-event.interface';
import { CreateGasMeterEventDto } from './dto/create-gas-meter-event.dto';
import { UpdateGasMeterEventDto } from './dto/update-gas-meter-event.dto';
import { QueryGasMeterEventDto } from './dto/query-gas-meter-event.dto';

@Injectable()
export class GasMeterEventsService {
  private readonly logger = new Logger(GasMeterEventsService.name);
  private readonly tableName: string;

  constructor(
    private readonly clickhouseService: ClickHouseService,
    private readonly clickHouseDateTimeService: ClickHouseDateTimeService,
    private readonly configService: ConfigService,
  ) {
    const database = this.configService.get<string>(
      'clickhouse.database',
      'iot_raw_data',
    );
    this.tableName = `${database}.latest_gas_meter_events`;
  }

  /**
   * Find all gas meter events with pagination and filters
   */
  async findAll(query: QueryGasMeterEventDto): Promise<{
    list: LatestGasMeterEvent[];
    totalCount: number;
    pageNum: number;
    pageSize: number;
  }> {
    const pageNum = query.pageNum || 1;
    const pageSize = query.pageSize || 10;
    const offset = (pageNum - 1) * pageSize;

    // Build WHERE clause
    const whereConditions: string[] = [];

    if (query.sn) {
      whereConditions.push(`sn = {sn:String}`);
    }

    if (query.company_code) {
      whereConditions.push(`company_code = {company_code:String}`);
    }

    if (query.startTime) {
      whereConditions.push(`date_last_seen_utc >= {startTime:DateTime}`);
    }

    if (query.endTime) {
      whereConditions.push(`date_last_seen_utc <= {endTime:DateTime}`);
    }

    const whereClause =
      whereConditions.length > 0
        ? `WHERE ${whereConditions.join(' AND ')}`
        : '';

    // Build query parameters
    const params: Record<string, unknown> = {};
    if (query.sn) params.sn = query.sn;
    if (query.company_code) params.company_code = query.company_code;
    if (query.startTime) {
      params.startTime =
        this.clickHouseDateTimeService.convertToClickHouseDateTime(
          query.startTime,
        );
    }
    if (query.endTime) {
      params.endTime =
        this.clickHouseDateTimeService.convertToClickHouseDateTime(
          query.endTime,
        );
    }

    // Count query
    const countQuery = `SELECT count() as total FROM ${this.tableName} ${whereClause}`;
    const countResult = await this.clickhouseService.query<{ total: number }>(
      countQuery,
      params,
    );
    const totalCount = countResult[0]?.total || 0;

    // Data query
    const dataQuery = `
      SELECT * FROM ${this.tableName}
      ${whereClause}
      ORDER BY sn, company_code, date_last_seen_utc DESC
      LIMIT {limit:UInt64} OFFSET {offset:UInt64}
    `;

    params.limit = pageSize;
    params.offset = offset;

    const list = await this.clickhouseService.query<LatestGasMeterEvent>(
      dataQuery,
      params,
    );

    return {
      list,
      totalCount: Number(totalCount),
      pageNum,
      pageSize,
    };
  }

  /**
   * Find one gas meter event by ID
   */
  async findOne(id: string): Promise<LatestGasMeterEvent> {
    const query = `
      SELECT * FROM ${this.tableName}
      WHERE id = {id:String}
      LIMIT 1
    `;

    const results = await this.clickhouseService.query<LatestGasMeterEvent>(
      query,
      { id },
    );

    if (results.length === 0) {
      this.logger.warn(`Gas meter event with ID ${id} not found`);
      throw new NotFoundException(`Gas meter event with ID ${id} not found`);
    }

    return results[0];
  }

  /**
   * Create a new gas meter event
   */
  async create(
    createDto: CreateGasMeterEventDto,
  ): Promise<LatestGasMeterEvent> {
    try {
      // Convert DTO to entity format
      const eventData: LatestGasMeterEvent = {
        id: createDto.id,
        date_last_seen_utc:
          this.clickHouseDateTimeService.convertToClickHouseDateTime(
            createDto.date_last_seen_utc,
          ),
        sn: createDto.sn,
        company_code: createDto.company_code,
        h2s_reading: createDto.h2s_reading ?? null,
        co_reading: createDto.co_reading ?? null,
        o2_reading: createDto.o2_reading ?? null,
        lel_reading: createDto.lel_reading ?? null,
        ch4_reading: createDto.ch4_reading ?? null,
        co2_reading: createDto.co2_reading ?? null,
        pm25_reading: createDto.pm25_reading ?? null,
        temperature_reading: createDto.temperature_reading ?? null,
        ch2o_reading: createDto.ch2o_reading ?? 0,
        humidity_reading: createDto.humidity_reading ?? 0,
        so2_reading: createDto.so2_reading ?? null,
        offline_reading: createDto.offline_reading ?? null,
        lel_m_reading: createDto.lel_m_reading ?? null,
      };

      await this.clickhouseService.insert(this.tableName, [
        eventData as unknown as Record<string, unknown>,
      ]);

      this.logger.log(
        `Gas meter event created successfully with ID: ${createDto.id}`,
      );
      return eventData;
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : 'Unknown error';
      this.logger.error(
        `Failed to create gas meter event: ${errorMessage}`,
        error,
      );
      throw new BadRequestException(
        `Failed to create gas meter event: ${errorMessage}`,
      );
    }
  }

  /**
   * Update a gas meter event
   * Note: ClickHouse doesn't support UPDATE directly, so we use ALTER TABLE UPDATE
   */
  async update(
    id: string,
    updateDto: UpdateGasMeterEventDto,
  ): Promise<LatestGasMeterEvent> {
    // First check if exists
    await this.findOne(id);

    try {
      // Build UPDATE query
      const updateFields: string[] = [];
      const params: Record<string, unknown> = { id };

      if (updateDto.date_last_seen_utc !== undefined) {
        updateFields.push(`date_last_seen_utc = {date_last_seen_utc:DateTime}`);
        params.date_last_seen_utc =
          this.clickHouseDateTimeService.convertToClickHouseDateTime(
            updateDto.date_last_seen_utc,
          );
      }

      if (updateDto.sn !== undefined) {
        updateFields.push(`sn = {sn:String}`);
        params.sn = updateDto.sn;
      }

      if (updateDto.company_code !== undefined) {
        updateFields.push(`company_code = {company_code:String}`);
        params.company_code = updateDto.company_code;
      }

      if (updateDto.h2s_reading !== undefined) {
        updateFields.push(`h2s_reading = {h2s_reading:Float32}`);
        params.h2s_reading = updateDto.h2s_reading;
      }

      if (updateDto.co_reading !== undefined) {
        updateFields.push(`co_reading = {co_reading:Float32}`);
        params.co_reading = updateDto.co_reading;
      }

      if (updateDto.o2_reading !== undefined) {
        updateFields.push(`o2_reading = {o2_reading:Float32}`);
        params.o2_reading = updateDto.o2_reading;
      }

      if (updateDto.lel_reading !== undefined) {
        updateFields.push(`lel_reading = {lel_reading:Float32}`);
        params.lel_reading = updateDto.lel_reading;
      }

      if (updateDto.ch4_reading !== undefined) {
        updateFields.push(`ch4_reading = {ch4_reading:Float32}`);
        params.ch4_reading = updateDto.ch4_reading;
      }

      if (updateDto.co2_reading !== undefined) {
        updateFields.push(`co2_reading = {co2_reading:Float32}`);
        params.co2_reading = updateDto.co2_reading;
      }

      if (updateDto.pm25_reading !== undefined) {
        updateFields.push(`pm25_reading = {pm25_reading:Float32}`);
        params.pm25_reading = updateDto.pm25_reading;
      }

      if (updateDto.temperature_reading !== undefined) {
        updateFields.push(
          `temperature_reading = {temperature_reading:Float32}`,
        );
        params.temperature_reading = updateDto.temperature_reading;
      }

      if (updateDto.ch2o_reading !== undefined) {
        updateFields.push(`ch2o_reading = {ch2o_reading:Decimal(10,0)}`);
        params.ch2o_reading = updateDto.ch2o_reading;
      }

      if (updateDto.humidity_reading !== undefined) {
        updateFields.push(
          `humidity_reading = {humidity_reading:Decimal(10,0)}`,
        );
        params.humidity_reading = updateDto.humidity_reading;
      }

      if (updateDto.so2_reading !== undefined) {
        updateFields.push(`so2_reading = {so2_reading:Float32}`);
        params.so2_reading = updateDto.so2_reading;
      }

      if (updateDto.offline_reading !== undefined) {
        updateFields.push(`offline_reading = {offline_reading:String}`);
        params.offline_reading = updateDto.offline_reading;
      }

      if (updateDto.lel_m_reading !== undefined) {
        updateFields.push(`lel_m_reading = {lel_m_reading:String}`);
        params.lel_m_reading = updateDto.lel_m_reading;
      }

      if (updateFields.length === 0) {
        return await this.findOne(id);
      }

      // Use ALTER TABLE UPDATE for ClickHouse
      const updateQuery = `
        ALTER TABLE ${this.tableName}
        UPDATE ${updateFields.join(', ')}
        WHERE id = {id:String}
      `;

      await this.clickhouseService.command(updateQuery, params);

      this.logger.log(`Gas meter event with ID ${id} updated successfully`);
      return await this.findOne(id);
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : 'Unknown error';
      this.logger.error(
        `Failed to update gas meter event: ${errorMessage}`,
        error,
      );
      throw new BadRequestException(
        `Failed to update gas meter event: ${errorMessage}`,
      );
    }
  }

  /**
   * Delete a gas meter event
   * Note: ClickHouse doesn't support DELETE directly, so we use ALTER TABLE DELETE
   */
  async remove(id: string): Promise<void> {
    // First check if exists
    await this.findOne(id);

    try {
      const deleteQuery = `
        ALTER TABLE ${this.tableName}
        DELETE WHERE id = {id:String}
      `;

      await this.clickhouseService.command(deleteQuery, { id });
      this.logger.log(`Gas meter event with ID ${id} deleted successfully`);
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : 'Unknown error';
      this.logger.error(
        `Failed to delete gas meter event: ${errorMessage}`,
        error,
      );
      throw new BadRequestException(
        `Failed to delete gas meter event: ${errorMessage}`,
      );
    }
  }
}
