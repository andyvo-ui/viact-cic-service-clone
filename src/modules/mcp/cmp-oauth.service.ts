import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import axios, { AxiosInstance } from 'axios';
import { InjectModel } from '@nestjs/sequelize';
import { CicMcpClient } from './entities/cic-mcp-client.entity';

interface TokenResponse {
  access_token: string;
  refresh_token: string;
  token_type: string;
  expires_in: number;
  scope: string;
}

interface CachedToken {
  accessToken: string;
  refreshToken: string;
  expiresAt: number; // Unix timestamp in milliseconds
  tokenType: string;
  scope: string;
}

/**
 * Service to manage OAuth 2.0 authentication
 * Supports authorization_code and client_credentials grant types
 * Automatically handles token refresh when needed
 */
@Injectable()
export class CmpOAuthService {
  private readonly logger = new Logger(CmpOAuthService.name);
  private readonly axiosInstance: AxiosInstance;
  private cachedTokens = new Map<string, CachedToken>();
  private refreshPromises = new Map<string, Promise<string>>();
  private authorizationCode: string | null = null;

  constructor(
    private readonly configService: ConfigService,
    @InjectModel(CicMcpClient)
    private readonly mcpClientRepo: typeof CicMcpClient,
  ) {
    const domain = this.configService.get<string>('cmp.domain') || '';
    if (!domain) {
      this.logger.warn(
        'CMP_DOMAIN is not configured. OAuth service may not work correctly.',
      );
    }

    this.axiosInstance = axios.create({
      baseURL: domain || undefined,
      timeout: 10000,
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
      },
    });
  }

  /**
   * Get access token, automatically refresh if needed
   * @returns Promise<string> Access token
   */
  async getAccessToken(siteId?: string): Promise<string> {
    const cacheKey = siteId || 'default';
    const cachedToken = this.cachedTokens.get(cacheKey);

    if (cachedToken && this.isTokenValid(cachedToken)) {
      return cachedToken.accessToken;
    }

    if (cachedToken && this.shouldRefreshToken(cachedToken)) {
      return this.refreshAccessToken(siteId);
    }

    return this.fetchNewToken(siteId);
  }

  /**
   * Get cached token if available and valid
   * @returns string | null Access token or null if not available/valid
   */
  getCachedToken(siteId?: string): string | null {
    const cacheKey = siteId || 'default';
    const cachedToken = this.cachedTokens.get(cacheKey);
    if (cachedToken && this.isTokenValid(cachedToken)) {
      return cachedToken.accessToken;
    }
    return null;
  }

  /**
   * Clear cached token (useful for testing or forced refresh)
   */
  clearTokenCache(siteId?: string): void {
    if (siteId) {
      this.cachedTokens.delete(siteId);
    } else {
      this.cachedTokens.clear();
    }
    this.logger.log('Token cache cleared');
  }

  /**
   * Get authorization URL for Step 1 of OAuth 2.0 authorization code grant
   * @param redirectUrl Redirect URL where authorization code will be sent
   * @returns Authorization URL
   */
  getAuthorizationUrl(redirectUrl: string): string {
    const domain = this.configService.get<string>('cmp.domain') || '';
    const clientId = this.configService.get<string>('cmp.clientId');

    if (!domain || !clientId) {
      throw new Error(
        'CMP_DOMAIN and CMP_CLIENT_ID must be configured to get authorization URL',
      );
    }

    const params = new URLSearchParams({
      response_type: 'code',
      client_id: clientId,
      redirect_url: redirectUrl,
    });

    return `${domain}/oauth/authorize?${params.toString()}`;
  }

  /**
   * Set authorization code (typically called after user authorizes and redirects back)
   * @param code Authorization code from redirect URL
   */
  setAuthorizationCode(code: string): void {
    this.authorizationCode = code;
    this.logger.log('Authorization code set');
  }

  /**
   * Get authorization code
   * @returns Authorization code or null if not set
   */
  getAuthorizationCode(): string | null {
    return this.authorizationCode;
  }

  /**
   * Fetch new access token using grant type from config
   * Supports authorization_code and client_credentials grant types
   */
  private async fetchNewToken(siteId?: string): Promise<string> {
    const cacheKey = siteId || 'default';
    if (this.refreshPromises.has(cacheKey)) {
      return this.refreshPromises.get(cacheKey) as Promise<string>;
    }

    const refreshPromise = (async () => {
      try {
        const {
          clientId,
          clientSecret,
          domain: clientDomain,
        } = await this.getClientCredentials(siteId);

        const domain =
          clientDomain || this.configService.get<string>('cmp.domain') || '';
        const grantType =
          this.configService.get<string>('cmp.grantType') ||
          'authorization_code';

        if (!clientId || !clientSecret) {
          throw new Error(
            'CMP_CLIENT_ID and CMP_CLIENT_SECRET must be configured',
          );
        }

        if (!domain) {
          throw new Error('CMP_DOMAIN must be configured');
        }

        this.logger.log(`Fetching new token using ${grantType} grant...`);

        const params = new URLSearchParams();
        params.append('client_id', clientId);
        params.append('client_secret', clientSecret);
        params.append('grant_type', grantType);

        // Add grant type specific parameters
        if (grantType === 'authorization_code') {
          if (!this.authorizationCode) {
            throw new Error(
              'Authorization code is required for authorization_code grant. Please set it using setAuthorizationCode() or get authorization URL using getAuthorizationUrl()',
            );
          }
          params.append('code', this.authorizationCode);
        }
        // For client_credentials, no additional parameters needed

        const response = await this.axiosInstance.post<TokenResponse>(
          `${domain}/oauth/token`,
          params.toString(),
        );

        const tokenData = response.data;
        this.cacheToken(cacheKey, tokenData);

        this.logger.log(
          `Token obtained successfully (expires in ${tokenData.expires_in}s)`,
        );

        return tokenData.access_token;
      } catch (error) {
        this.logger.error(
          `Failed to get token: ${
            error instanceof Error ? error.message : 'Unknown error'
          }`,
        );
        throw error;
      } finally {
        this.refreshPromises.delete(cacheKey);
      }
    })();

    this.refreshPromises.set(cacheKey, refreshPromise);
    return refreshPromise;
  }

  /**
   * Refresh access token using refresh_token
   * Falls back to authorization code grant if refresh token is not available
   */
  private async refreshAccessToken(siteId?: string): Promise<string> {
    const cacheKey = siteId || 'default';
    if (this.refreshPromises.has(cacheKey)) {
      return this.refreshPromises.get(cacheKey) as Promise<string>;
    }

    const cachedToken = this.cachedTokens.get(cacheKey);
    if (!cachedToken?.refreshToken) {
      this.logger.warn(
        'No refresh token, getting new token using authorization code',
      );
      return this.fetchNewToken(siteId);
    }

    const refreshToken = cachedToken.refreshToken;

    const refreshPromise = (async () => {
      try {
        const clientId = this.configService.get<string>('cmp.clientId');
        const clientSecret = this.configService.get<string>('cmp.clientSecret');
        const domain = this.configService.get<string>('cmp.domain') || '';

        if (!clientId || !clientSecret || !domain) {
          throw new Error('CMP OAuth configuration is incomplete');
        }

        this.logger.log('Refreshing token...');

        const params = new URLSearchParams();
        params.append('client_id', clientId);
        params.append('client_secret', clientSecret);
        params.append('grant_type', 'refresh_token');
        params.append('refresh_token', refreshToken);

        const response = await this.axiosInstance.post<TokenResponse>(
          `${domain}/oauth/token`,
          params.toString(),
        );

        const tokenData = response.data;
        this.cacheToken(cacheKey, tokenData);

        this.logger.log(
          `Token refreshed successfully (expires in ${tokenData.expires_in}s)`,
        );

        return tokenData.access_token;
      } catch (error) {
        this.logger.error(
          `Failed to refresh token: ${
            error instanceof Error ? error.message : 'Unknown error'
          }`,
        );
        // If refresh fails, try to get a new token using authorization code
        this.cachedTokens.delete(cacheKey);
        return this.fetchNewToken(siteId);
      } finally {
        this.refreshPromises.delete(cacheKey);
      }
    })();

    this.refreshPromises.set(cacheKey, refreshPromise);
    return refreshPromise;
  }

  /**
   * Cache token with expiration time
   */
  private cacheToken(cacheKey: string, tokenData: TokenResponse): void {
    const expiresInMs = tokenData.expires_in * 1000; // Convert seconds to milliseconds
    const now = Date.now();
    const expiresAt = now + expiresInMs;

    const token: CachedToken = {
      accessToken: tokenData.access_token,
      refreshToken: tokenData.refresh_token,
      expiresAt,
      tokenType: tokenData.token_type,
      scope: tokenData.scope,
    };

    this.cachedTokens.set(cacheKey, token);
  }

  /**
   * Check if token is still valid (not expired)
   */
  private isTokenValid(token: CachedToken): boolean {
    const now = Date.now();
    // Add 1 minute buffer to account for clock skew and network delays
    const bufferMs = 60000; // 1 minute
    return token.expiresAt > now + bufferMs;
  }

  /**
   * Check if token should be refreshed (close to expiration)
   */
  private shouldRefreshToken(token: CachedToken): boolean {
    const refreshThresholdSeconds =
      this.configService.get<number>('cmp.refreshThresholdSeconds') || 300;
    const refreshThresholdMs = refreshThresholdSeconds * 1000;
    const now = Date.now();
    const timeUntilExpiry = token.expiresAt - now;

    return timeUntilExpiry <= refreshThresholdMs;
  }

  /**
   * Call CMP API with automatic token management
   * @param endpoint API endpoint (relative path, e.g., '/api/v1.0.0/measurementTypes/AI_Monitoring/devices')
   * @param method HTTP method (default: 'GET')
   * @param data Request body (optional)
   * @param headers Additional headers (optional)
   * @returns Promise with API response data
   */
  async callApi<T = unknown>(
    endpoint: string,
    method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE' = 'GET',
    data?: unknown,
    headers?: Record<string, string>,
    siteId?: string,
  ): Promise<T> {
    try {
      // Get access token (automatically refresh if needed)
      const resolvedSiteId = this.extractSiteId(data) || siteId;
      const accessToken = await this.getAccessToken(resolvedSiteId);

      // Build request config
      const requestHeaders: Record<string, string> = {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
        ...headers,
      };

      this.logger.log(`Calling CMP API: ${method} ${endpoint}`);

      // Make API call
      const response = await this.axiosInstance.request<T>({
        method,
        url: endpoint,
        data,
        headers: requestHeaders,
      });

      this.logger.log(`CMP API success: ${method} ${endpoint}`);

      return response.data;
    } catch (error) {
      this.logger.error(
        `Failed to call CMP API ${method} ${endpoint}: ${
          error instanceof Error ? error.message : 'Unknown error'
        }`,
      );
      throw error;
    }
  }

  private extractSiteId(data: unknown): string | undefined {
    if (!data) return undefined;
    if (Array.isArray(data) && data.length > 0) {
      return this.extractSiteId(data[0]);
    }
    if (typeof data === 'object') {
      const obj = data as Record<string, unknown>;
      const siteId =
        (obj['siteId'] as string | undefined) ||
        (obj['site_id'] as string | undefined) ||
        (obj['company_code'] as string | undefined);
      return siteId;
    }
    return undefined;
  }

  private async getClientCredentials(
    siteId?: string,
  ): Promise<{ clientId: string; clientSecret: string; domain?: string }> {
    if (siteId) {
      const record = await this.mcpClientRepo.findOne({
        where: { site_id: siteId },
      });
      if (record) {
        return {
          clientId: record.client_id,
          clientSecret: record.client_secret,
          domain: record.domain || undefined,
        };
      }
    }

    return {
      clientId: this.configService.get<string>('cmp.clientId') || '',
      clientSecret: this.configService.get<string>('cmp.clientSecret') || '',
      domain: this.configService.get<string>('cmp.domain') || undefined,
    };
  }
}
