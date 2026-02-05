/**
 * CMP Authentication Helper for E2E Tests
 * Fetches real OAuth access tokens from CMP using client_credentials grant
 */
import * as dotenv from 'dotenv';
import * as path from 'path';
import axios from 'axios';

// Load environment variables from .env.development
dotenv.config({
  path: path.resolve(process.cwd(), '.env.development'),
});

export interface TokenResponse {
  access_token: string;
  token_type: string;
  expires_in: number;
  refresh_token?: string;
  scope?: string;
}

export interface CmpConfig {
  domain: string;
  tokenUrl: string;
  clientId: string;
  clientSecret: string;
}

let cachedToken: string | null = null;
let tokenExpiresAt: number = 0;

/**
 * Default CMP API URL for local development/testing
 */
export const DEFAULT_CMP_DOMAIN = 'http://localhost:4000';

/**
 * Get CMP configuration from environment variables
 * Falls back to localhost:4000 for local testing
 */
export function getCmpConfig(): CmpConfig {
  const domain =
    process.env.E2E_CMP_DOMAIN ||
    process.env.CMP_VENDOR_DOMAIN ||
    DEFAULT_CMP_DOMAIN;

  const tokenUrl =
    process.env.E2E_CMP_TOKEN_URL ||
    process.env.CMP_VENDOR_AUTHORIZE_URL ||
    `${domain}/oauth/token`;

  const clientId =
    process.env.E2E_CMP_CLIENT_ID || process.env.CMP_VENDOR_CLIENT_ID || '';

  const clientSecret =
    process.env.E2E_CMP_CLIENT_SECRET ||
    process.env.CMP_VENDOR_CLIENT_SECRET ||
    '';

  return { domain, tokenUrl, clientId, clientSecret };
}

/**
 * Check if CMP credentials are configured
 */
export function hasCmpCredentials(): boolean {
  const { clientId, clientSecret } = getCmpConfig();
  return !!(clientId && clientSecret);
}

/**
 * Fetch access token from CMP using client_credentials grant
 * Caches the token and reuses until near expiration
 */
export async function getCmpAccessToken(): Promise<string> {
  // Return cached token if still valid (with 60s buffer)
  if (cachedToken && Date.now() < tokenExpiresAt - 10000) {
    return cachedToken;
  }

  const { tokenUrl, clientId, clientSecret } = getCmpConfig();

  if (!clientId || !clientSecret) {
    throw new Error(
      'Missing CMP credentials. Set E2E_CMP_CLIENT_ID and E2E_CMP_CLIENT_SECRET ' +
        'or CMP_VENDOR_CLIENT_ID and CMP_VENDOR_CLIENT_SECRET environment variables.',
    );
  }

  try {
    const response = await axios.post<TokenResponse>(
      tokenUrl,
      {
        grant_type: 'client_credentials',
        client_id: clientId,
        client_secret: clientSecret,
      },
      {
        headers: {
          'Content-Type': 'application/json',
        },
        timeout: 10000,
      },
    );

    const { access_token, expires_in } = response.data;

    // Cache the token
    cachedToken = access_token;
    tokenExpiresAt = Date.now() + expires_in * 1000;

    return access_token;
  } catch (error) {
    if (axios.isAxiosError(error)) {
      throw new Error(
        `Failed to get CMP token: ${error.response?.status} ${error.response?.statusText} - ${JSON.stringify(error.response?.data)}`,
      );
    }
    throw error;
  }
}

/**
 * Clear cached token (useful for testing token refresh scenarios)
 */
export function clearCmpTokenCache(): void {
  cachedToken = null;
  tokenExpiresAt = 0;
}

/**
 * Get authorization header value for CMP
 */
export async function getCmpAuthHeader(): Promise<string> {
  const token = await getCmpAccessToken();
  return `Bearer ${token}`;
}

/**
 * Fetch and cache CMP token once at the start of the test suite.
 * Call this in beforeAll() of e2e specs that use callCmpApi so the token
 * is obtained once and reused for all tests in the suite.
 */
export async function initCmpAuthForSuite(): Promise<string> {
  return getCmpAccessToken();
}

/**
 * CIC Response codes
 */
export const CicResponseCode = {
  SUCCESS: 10000,
  INVALID_PARAM: 10001,
  MISSING_PARAMETERS: 10002,
  BAD_REQUEST: 40000,
  UNAUTHORIZED: 40100,
  FORBIDDEN: 40300,
  NOT_FOUND: 40400,
  INTERNAL_SERVER_ERROR: 50000,
} as const;

/**
 * Make a real HTTP call to CMP API.
 * When authToken is provided (e.g. from beforeAll), it is used and UMS is not called.
 */
export async function callCmpApi<T = unknown>(
  endpoint: string,
  method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE' = 'GET',
  data?: unknown,
  authToken?: string,
): Promise<{ status: number; data: T }> {
  const { domain } = getCmpConfig();
  const authHeader = authToken
    ? `Bearer ${authToken}`
    : await getCmpAuthHeader();

  const url = `${domain}${endpoint}`;

  try {
    const response = await axios.request<T>({
      method,
      url,
      data,
      headers: {
        Authorization: authHeader,
        'Content-Type': 'application/json',
      },
      timeout: 30000,
      // Don't throw on non-2xx status - we want to inspect the response
      validateStatus: () => true,
    });

    return {
      status: response.status,
      data: response.data,
    };
  } catch (error) {
    if (axios.isAxiosError(error)) {
      throw new Error(
        `CMP API call failed: ${method} ${url} - ${error.message}`,
      );
    }
    throw error;
  }
}

/**
 * Assert CMP success response
 * Verifies both HTTP 200 status and CIC code 10000
 */
export function assertCmpSuccess(
  response: { status: number; data: unknown },
  message?: string,
): void {
  const prefix = message ? `${message}: ` : '';

  // Check HTTP status
  expect(response.status).toBe(200);

  // Check CIC response code
  const data = response.data as { code?: number; msg?: string };
  expect(data).toHaveProperty('code');
  expect(data.code).toBe(CicResponseCode.SUCCESS);
}
