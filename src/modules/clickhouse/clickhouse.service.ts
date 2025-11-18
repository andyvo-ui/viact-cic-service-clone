import {
  Injectable,
  Logger,
  OnModuleInit,
  OnModuleDestroy,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createClient, ClickHouseClient } from '@clickhouse/client';
import { ClickHouseConfig } from '../../config/clickhouse.config';

/**
 * ClickHouse Service
 * Provides methods to interact with ClickHouse database
 */
@Injectable()
export class ClickHouseService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(ClickHouseService.name);
  private client: ClickHouseClient;

  constructor(private readonly configService: ConfigService) {}

  async onModuleInit() {
    try {
      const config = this.configService.get<ClickHouseConfig>('clickhouse');
      if (!config) {
        throw new Error('ClickHouse configuration is missing');
      }

      this.logger.log('Initializing ClickHouse connection...');

      this.client = createClient({
        url: config.url,
        username: config.username,
        password: config.password,
        database: config.database,
        request_timeout: config.requestTimeout,
        max_open_connections: config.maxOpenConnections,
        compression: {
          request: config.compression.request,
          response: config.compression.response,
        },
        application: config.application,
      });

      // Test connection
      await this.client.ping();
      this.logger.log('ClickHouse connection established successfully');
    } catch (error) {
      this.logger.error('Failed to initialize ClickHouse connection', error);
      throw error;
    }
  }

  async onModuleDestroy() {
    try {
      if (this.client) {
        await this.client.close();
        this.logger.log('ClickHouse connection closed');
      }
    } catch (error) {
      this.logger.error('Error closing ClickHouse connection', error);
    }
  }

  /**
   * Execute a query and return results
   * @param query SQL query string
   * @param params Optional query parameters
   * @returns Query result
   */
  async query<T = unknown>(
    query: string,
    params?: Record<string, unknown>,
  ): Promise<T[]> {
    try {
      if (this.configService.get('clickhouse.logging')) {
        this.logger.debug(`Executing query: ${query}`);
      }

      const result = await this.client.query({
        query,
        query_params: params,
        format: 'JSONEachRow',
      });

      return await result.json<T>();
    } catch (error) {
      this.logger.error(`Query execution failed: ${query}`, error);
      throw error;
    }
  }

  /**
   * Execute a command (INSERT, CREATE, DROP, etc.)
   * @param command SQL command string
   * @param params Optional command parameters
   */
  async command(
    command: string,
    params?: Record<string, unknown>,
  ): Promise<void> {
    try {
      if (this.configService.get('clickhouse.logging')) {
        this.logger.debug(`Executing command: ${command}`);
      }

      await this.client.command({
        query: command,
        query_params: params,
      });
    } catch (error) {
      this.logger.error(`Command execution failed: ${command}`, error);
      throw error;
    }
  }

  /**
   * Insert data into a table
   * @param table Table name
   * @param data Array of objects to insert
   */
  async insert<T extends Record<string, unknown>>(
    table: string,
    data: T[],
  ): Promise<void> {
    try {
      if (this.configService.get('clickhouse.logging')) {
        this.logger.debug(`Inserting ${data.length} rows into ${table}`);
      }

      await this.client.insert({
        table,
        values: data,
        format: 'JSONEachRow',
      });
    } catch (error) {
      this.logger.error(`Insert failed for table: ${table}`, error);
      throw error;
    }
  }

  /**
   * Get the ClickHouse client instance (for advanced usage)
   * @returns ClickHouse client
   */
  getClient(): ClickHouseClient {
    return this.client;
  }

  /**
   * Check if ClickHouse is available
   * @returns True if connection is healthy
   */
  async ping(): Promise<boolean> {
    try {
      await this.client.ping();
      return true;
    } catch (error) {
      this.logger.error('ClickHouse ping failed', error);
      return false;
    }
  }
}
