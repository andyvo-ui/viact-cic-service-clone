/**
 * UMS Authentication Helper for E2E Tests
 * Uses AuthService.issueToken to obtain OAuth access tokens (client_credentials grant)
 */
import * as dotenv from 'dotenv';
import * as path from 'path';
import { AuthService } from '../../../src/modules/auth/auth.service';

// Load environment variables from .env.development
dotenv.config({
  path: path.resolve(process.cwd(), '.env.development'),
});

/** Shape of token response from AuthService.issueToken (UMS API envelope) */
interface IssueTokenResponse {
  access_token: string;
  expires_in: number;
  token_type?: string;
  refresh_token?: string;
  scope?: string;
}

let cachedToken: string | null = null;
let tokenExpiresAt: number = 0;

/**
 * Get E2E UMS client credentials from environment
 */
function getUmsCredentials(): { clientId: string; clientSecret: string } {
  const clientId = process.env.E2E_UMS_CLIENT_ID;
  const clientSecret = process.env.E2E_UMS_CLIENT_SECRET;

  if (!clientId || !clientSecret) {
    throw new Error(
      'Missing UMS environment variables. Required: E2E_UMS_CLIENT_ID, E2E_UMS_CLIENT_SECRET',
    );
  }

  return { clientId, clientSecret };
}

/**
 * Fetch access token via AuthService.issueToken (client_credentials grant).
 * Caches the token and reuses until near expiration.
 */
export async function getAccessToken(
  authService: AuthService,
): Promise<string> {
  // Return cached token if still valid (with 60s buffer)
  if (cachedToken && Date.now() < tokenExpiresAt - 60000) {
    return cachedToken;
  }

  const { clientId, clientSecret } = getUmsCredentials();

  const data = (await authService.issueToken({
    client_id: clientId,
    client_secret: clientSecret,
    grant_type: 'client_credentials',
  })) as IssueTokenResponse;

  if (!data?.access_token || typeof data.expires_in !== 'number') {
    throw new Error(
      `Unexpected token response from UMS: ${JSON.stringify(data)}`,
    );
  }

  cachedToken = data.access_token;
  tokenExpiresAt = Date.now() + data.expires_in * 1000;

  return data.access_token;
}

/**
 * Clear cached token (useful for testing token refresh scenarios)
 */
export function clearTokenCache(): void {
  cachedToken = null;
  tokenExpiresAt = 0;
}

/**
 * Get authorization header value using AuthService.issueToken
 */
export async function getAuthHeader(authService: AuthService): Promise<string> {
  const token = await getAccessToken(authService);
  return `Bearer ${token}`;
}
