import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import axios, { AxiosInstance } from 'axios';

/**
 * Service to call DOT_AI API
 * Uses DOT_AI_URL as base URL and DOT_AI_SECRET for authentication
 */
@Injectable()
export class DotAiService {
  private readonly logger = new Logger(DotAiService.name);
  private readonly axiosInstance: AxiosInstance;

  constructor(private readonly configService: ConfigService) {
    const baseURL = this.configService.get<string>('DOT_AI_URL') || '';
    const secret = this.configService.get<string>('DOT_AI_API_KEY') || '';

    if (!baseURL) {
      this.logger.warn(
        'DOT_AI_URL is not configured. DOT_AI service may not work correctly.',
      );
    }

    if (!secret) {
      this.logger.warn(
        'DOT_AI_API_KEY is not configured. DOT_AI service may not work correctly.',
      );
    }

    this.axiosInstance = axios.create({
      baseURL: baseURL || undefined,
      timeout: 30000,
      headers: {
        'Content-Type': 'application/json',
        Authorization: secret ? `Bearer ${secret}` : undefined,
      },
    });
  }

  /**
   * Call DOT_AI API
   * @param endpoint API endpoint (relative path, e.g., '/permits/123/pdf')
   * @param method HTTP method (default: 'GET')
   * @param data Request body (optional)
   * @param config Additional axios config (headers, responseType, etc.)
   * @returns Promise with API response data
   */
  async callApi<T = unknown>(
    endpoint: string,
    method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE' = 'GET',
    data?: unknown,
    config?: {
      headers?: Record<string, string>;
      responseType?: 'arraybuffer' | 'blob' | 'json' | 'text' | 'stream';
    },
  ): Promise<T> {
    try {
      // Build request config
      const requestHeaders: Record<string, string> = {
        'Content-Type': 'application/json',
        ...config?.headers,
      };

      this.logger.log(`Calling DOT_AI API: ${method} ${endpoint}`);

      // Make API call
      const response = await this.axiosInstance.request<T>({
        method,
        url: endpoint,
        data,
        headers: requestHeaders,
        responseType: config?.responseType,
      });

      this.logger.log(`DOT_AI API success: ${method} ${endpoint}`);

      return response.data;
    } catch (error) {
      this.logger.error(
        `Failed to call DOT_AI API ${method} ${endpoint}: ${
          error instanceof Error ? error.message : 'Unknown error'
        }`,
      );
      throw error;
    }
  }

  /**
   * GET request to DOT_AI API
   */
  async get<T = unknown>(
    endpoint: string,
    config?: {
      headers?: Record<string, string>;
      responseType?: 'arraybuffer' | 'blob' | 'json' | 'text' | 'stream';
    },
  ): Promise<T> {
    return this.callApi<T>(endpoint, 'GET', undefined, config);
  }

  /**
   * POST request to DOT_AI API
   */
  async post<T = unknown>(
    endpoint: string,
    data?: unknown,
    headers?: Record<string, string>,
  ): Promise<T> {
    return this.callApi<T>(endpoint, 'POST', data, headers);
  }

  /**
   * PUT request to DOT_AI API
   */
  async put<T = unknown>(
    endpoint: string,
    data?: unknown,
    headers?: Record<string, string>,
  ): Promise<T> {
    return this.callApi<T>(endpoint, 'PUT', data, headers);
  }

  /**
   * PATCH request to DOT_AI API
   */
  async patch<T = unknown>(
    endpoint: string,
    data?: unknown,
    headers?: Record<string, string>,
  ): Promise<T> {
    return this.callApi<T>(endpoint, 'PATCH', data, headers);
  }

  /**
   * DELETE request to DOT_AI API
   */
  async delete<T = unknown>(
    endpoint: string,
    headers?: Record<string, string>,
  ): Promise<T> {
    return this.callApi<T>(endpoint, 'DELETE', undefined, headers);
  }
}
