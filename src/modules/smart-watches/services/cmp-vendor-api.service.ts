import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PushDeviceRequestDto } from '../dto/push-device-request.dto';
import { PushMeasurementRequestDto } from '../dto/push-measurement-request.dto';
import { PushAlertRequestDto } from '../dto/push-alert-request.dto';

/**
 * CMP Vendor API Service
 * Handles pushing data to external CMP vendor API
 */
@Injectable()
export class CmpVendorApiService {
  private readonly logger = new Logger(CmpVendorApiService.name);
  private readonly baseUrl: string;
  private readonly apiKey: string;
  private readonly timeout: number;

  constructor(private readonly configService: ConfigService) {
    this.baseUrl =
      this.configService.get<string>('CMP_VENDOR_API_BASE_URL') ||
      'https://domain/api/v1.0.0';
    this.apiKey = this.configService.get<string>('CMP_VENDOR_API_KEY') || '';
    this.timeout =
      this.configService.get<number>('CMP_VENDOR_API_TIMEOUT') || 30000;
  }

  /**
   * Push devices data to CMP vendor API
   * @param devices Array of device data in push format
   * @returns Promise<void>
   */
  async pushDevices(devices: PushDeviceRequestDto[]): Promise<void> {
    this.logger.log(`Pushing ${devices.length} device(s) to CMP vendor API`);

    const endpoint = `${this.baseUrl}/measurementTypes/Smart_Monitoring_Device/devices`;

    try {
      const response = await this.makeRequest(endpoint, 'POST', devices);

      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(
          `CMP vendor API returned ${response.status}: ${errorText}`,
        );
      }

      const result = (await response.json()) as unknown;
      this.logger.log(
        `Successfully pushed ${devices.length} device(s) to CMP vendor API`,
      );
      this.logger.debug(`Response: ${JSON.stringify(result)}`);
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : 'Unknown error';
      this.logger.error(
        `Failed to push devices to CMP vendor API: ${errorMessage}`,
        error instanceof Error ? error.stack : undefined,
      );
      throw error;
    }
  }

  /**
   * Push measurements data to CMP vendor API
   * @param measurements Array of measurement data in push format
   * @returns Promise<void>
   */
  async pushMeasurements(
    measurements: PushMeasurementRequestDto[],
  ): Promise<void> {
    this.logger.log(
      `Pushing ${measurements.length} measurement(s) to CMP vendor API`,
    );
    this.logger.log(
      `Full measurement data: ${JSON.stringify(measurements, null, 2)}`,
    );

    const endpoint = `${this.baseUrl}/measurementTypes/Smart_Monitoring_Device/measurements`;

    try {
      const response = await this.makeRequest(endpoint, 'POST', measurements);

      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(
          `CMP vendor API returned ${response.status}: ${errorText}`,
        );
      }

      const result = (await response.json()) as unknown;
      this.logger.log(
        `Successfully pushed ${measurements.length} measurement(s) to CMP vendor API`,
      );
      this.logger.debug(`Response: ${JSON.stringify(result)}`);
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : 'Unknown error';
      this.logger.error(
        `Failed to push measurements to CMP vendor API: ${errorMessage}`,
        error instanceof Error ? error.stack : undefined,
      );
      throw error;
    }
  }

  /**
   * Push alerts data to CMP vendor API
   * @param alerts Array of alert data in push format
   * @returns Promise<void>
   */
  async pushAlerts(alerts: PushAlertRequestDto[]): Promise<void> {
    this.logger.log(`Pushing ${alerts.length} alert(s) to CMP vendor API`);
    this.logger.log(`Full alert data: ${JSON.stringify(alerts, null, 2)}`);

    const endpoint = `${this.baseUrl}/measurementTypes/Smart_Monitoring_Device/alerts`;

    try {
      const response = await this.makeRequest(endpoint, 'POST', alerts);

      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(
          `CMP vendor API returned ${response.status}: ${errorText}`,
        );
      }

      const result = (await response.json()) as unknown;
      this.logger.log(
        `Successfully pushed ${alerts.length} alert(s) to CMP vendor API`,
      );
      this.logger.debug(`Response: ${JSON.stringify(result)}`);
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : 'Unknown error';
      this.logger.error(
        `Failed to push alerts to CMP vendor API: ${errorMessage}`,
        error instanceof Error ? error.stack : undefined,
      );
      throw error;
    }
  }

  /**
   * Make HTTP request to CMP vendor API
   * @param url API endpoint URL
   * @param method HTTP method
   * @param body Request body
   * @returns Promise<Response>
   */
  private async makeRequest(
    url: string,
    method: string,
    body: unknown,
  ): Promise<Response> {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), this.timeout);

    try {
      const response = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json;charset=UTF-8',
          Authorization: `Bearer ${this.apiKey}`,
        },
        body: JSON.stringify(body),
        signal: controller.signal,
      });

      clearTimeout(timeoutId);
      return response;
    } catch (error) {
      clearTimeout(timeoutId);
      if (error instanceof Error && error.name === 'AbortError') {
        throw new Error(`Request timeout after ${this.timeout}ms`);
      }
      throw error;
    }
  }
}
