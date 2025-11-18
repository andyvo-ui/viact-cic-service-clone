import { registerAs } from '@nestjs/config';

export interface ClickHouseConfig {
  url: string;
  host: string;
  port: number;
  username: string;
  password: string;
  database: string;
  requestTimeout: number;
  maxOpenConnections: number;
  compression: {
    request: boolean;
    response: boolean;
  };
  application: string;
  logging: boolean;
}

export default registerAs('clickhouse', () => {
  // Extract host and port from CLICKHOUSE_HOST if it's a URL
  let host = process.env.CLICKHOUSE_HOST || 'localhost';
  let port = process.env.CLICKHOUSE_PORT
    ? parseInt(process.env.CLICKHOUSE_PORT, 10)
    : 8123;

  // If CLICKHOUSE_HOST contains a URL (starts with http:// or https://), extract host and port
  if (host.startsWith('http://') || host.startsWith('https://')) {
    try {
      const url = new URL(host);
      host = url.hostname;
      port = url.port ? parseInt(url.port, 10) : port;
    } catch (error) {
      // If URL parsing fails, use defaults
      console.error(
        `Failed to parse CLICKHOUSE_HOST URL: ${process.env.CLICKHOUSE_HOST}`,
        error,
      );
      host = 'localhost';
      port = 8123;
    }
  }

  const url = process.env.CLICKHOUSE_URL || `http://${host}:${port}`;

  return {
    url,
    host,
    port,
    username: process.env.CLICKHOUSE_USERNAME || 'default',
    password: process.env.CLICKHOUSE_PASSWORD || '',
    database: process.env.CLICKHOUSE_DATABASE || 'default',
    // Connection configuration
    requestTimeout: process.env.CLICKHOUSE_REQUEST_TIMEOUT
      ? parseInt(process.env.CLICKHOUSE_REQUEST_TIMEOUT, 10)
      : 30000, // 30 seconds
    maxOpenConnections: process.env.CLICKHOUSE_MAX_OPEN_CONNECTIONS
      ? parseInt(process.env.CLICKHOUSE_MAX_OPEN_CONNECTIONS, 10)
      : 10,
    compression: {
      request: process.env.CLICKHOUSE_COMPRESSION_REQUEST === 'true',
      response: process.env.CLICKHOUSE_COMPRESSION_RESPONSE === 'true',
    },
    // Application name for logging
    application: process.env.CLICKHOUSE_APPLICATION || 'viact-cic-service',
    // Logging
    logging: process.env.CLICKHOUSE_LOGGING === 'true',
  };
});
