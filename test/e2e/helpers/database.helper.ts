import { Sequelize } from 'sequelize-typescript';
import * as path from 'node:path';
import * as fs from 'node:fs';
import * as dotenv from 'dotenv';

// Load environment variables from .env.development if not already set
// This allows tests to use database config from .env.development file
// Try .env.development first, then fallback to .env
const envDevelopmentFile = path.resolve(process.cwd(), '.env.development');
const envFile = path.resolve(process.cwd(), '.env');

// Load .env.development first (if exists), then .env (if exists)
// override: false means don't override existing env vars
if (fs.existsSync(envDevelopmentFile)) {
  dotenv.config({ path: envDevelopmentFile, override: false });
} else if (fs.existsSync(envFile)) {
  dotenv.config({ path: envFile, override: false });
}

/**
 * Database configuration for E2E tests
 *
 * IMPORTANT NOTES:
 * - This connects to the PROVIDER database (solution vendor), NOT CIC service database
 * - Pull APIs are READ-ONLY - we only query data, never create/update/delete
 * - Do NOT truncate or modify any tables in provider database
 * - Configuration is loaded from:
 *   1. Environment variables (DATABASE_HOST, DATABASE_USERNAME, etc.)
 *   2. .env.development file (if env vars not set)
 *   3. Placeholders (if neither is available)
 */
export interface TestDatabaseConfig {
  host: string;
  port: number;
  username: string;
  password: string;
  database: string;
  logging?: boolean;
}

/**
 * Get test database configuration
 * Reads from environment variables, .env.development file, or uses placeholders
 */
export function getTestDatabaseConfig(): TestDatabaseConfig {
  return {
    host: process.env.DATABASE_HOST || 'enter db host',
    port: process.env.DATABASE_PORT
      ? Number.parseInt(process.env.DATABASE_PORT, 10)
      : 3306,
    username: process.env.DATABASE_USERNAME || 'enter db username',
    password: process.env.DATABASE_PASSWORD || 'enter db password',
    database: process.env.DATABASE_SCHEMA || 'enter db schema',
    logging: process.env.DB_LOGGING === 'true',
  };
}

/**
 * Create Sequelize instance for testing
 */
export function createTestSequelizeInstance(
  config?: Partial<TestDatabaseConfig>,
): Sequelize {
  const dbConfig = { ...getTestDatabaseConfig(), ...config };

  // Validate that placeholders are replaced
  if (
    dbConfig.host === 'enter db host' ||
    dbConfig.username === 'enter db username' ||
    dbConfig.password === 'enter db password' ||
    dbConfig.database === 'enter db schema'
  ) {
    throw new Error(
      'Please replace database configuration placeholders with actual values from .env.development',
    );
  }

  return new Sequelize({
    dialect: 'mysql',
    host: dbConfig.host,
    port: dbConfig.port,
    username: dbConfig.username,
    password: dbConfig.password,
    database: dbConfig.database,
    logging: dbConfig.logging ? console.log : false,
    // Models will be loaded by NestJS, not here
  });
}

/**
 * Setup test database connection
 */
export async function setupTestDatabase(
  config?: Partial<TestDatabaseConfig>,
): Promise<Sequelize> {
  const sequelize = createTestSequelizeInstance(config);
  await sequelize.authenticate();
  return sequelize;
}

/**
 * Cleanup test database connection
 * Note: This only closes the connection, does NOT modify any data
 * Pull APIs are read-only and should not modify provider database
 */
export async function cleanupTestDatabase(sequelize: Sequelize): Promise<void> {
  await sequelize.close();
}
