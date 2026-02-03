import { BadRequestException } from '@nestjs/common';
import { ResponseCode } from '../constants/response-code.constant';

/**
 * Custom exception for missing parameters (CIC spec: 10002)
 * Used when required parameters are missing
 * Reference: CIC SSSS API Framework Baseline v0.12 - Appendix K, Page 197
 */
export class MissingParamException extends BadRequestException {
  constructor(message?: string) {
    super(
      message ||
        'Required parameters are missing. Please check if any parameters are missing.',
    );
  }

  /**
   * Get CIC response code for this exception
   */
  getResponseCode(): number {
    return ResponseCode.MISSING_PARAMETERS;
  }
}
