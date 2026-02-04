/**
 * UMS Authentication Helper for E2E Tests
 * Fetches real OAuth access tokens from UMS using client_credentials grant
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

let cachedToken: string | null = null;
let tokenExpiresAt: number = 0;

/**
 * Get UMS configuration from environment variables
 * OAUTH_HOST contains the full token URL (e.g., https://ums-ai-dev.viact.net/api/v1/clients/token)
 */
function getUmsConfig(): {
  tokenUrl: string;
  clientId: string;
  clientSecret: string;
} {
  const tokenUrl = process.env.OAUTH_HOST;
  const clientId = process.env.E2E_UMS_CLIENT_ID;
  const clientSecret = process.env.E2E_UMS_CLIENT_SECRET;

  if (!tokenUrl || !clientId || !clientSecret) {
    throw new Error(
      'Missing UMS environment variables. Required: OAUTH_HOST, E2E_UMS_CLIENT_ID, E2E_UMS_CLIENT_SECRET',
    );
  }

  return { tokenUrl, clientId, clientSecret };
}

/**
 * Fetch access token from UMS using client_credentials grant
 * Caches the token and reuses until near expiration
 */
export async function getAccessToken(): Promise<string> {
  // Return cached token if still valid (with 60s buffer)
  if (cachedToken && Date.now() < tokenExpiresAt - 60000) {
    return cachedToken;
  }

  const { tokenUrl, clientId, clientSecret } = getUmsConfig();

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
        `Failed to get UMS token: ${error.response?.status} ${error.response?.statusText} - ${JSON.stringify(error.response?.data)}`,
      );
    }
    throw error;
  }
}

/**
 * Clear cached token (useful for testing token refresh scenarios)
 */
export function clearTokenCache(): void {
  cachedToken = null;
  tokenExpiresAt = 0;
}

/**
 * Get authorization header value
 */
export async function getAuthHeader(): Promise<string> {
  const token = await getAccessToken();
  return `Bearer ${token}`;
}
