import { BadRequestException } from '@nestjs/common';
import { ResponseCode } from '../constants/response-code.constant';

/**
 * Custom exception for invalid parameters (CIC spec: 10001)
 * Used when request contains illegal or malformed parameters
 * Reference: CIC SSSS API Framework Baseline v0.12 - Appendix K, Page 197
 */
export class InvalidParamException extends BadRequestException {
  constructor(message?: string) {
    super(
      message ||
        'The request contains illegal parameters. Please check and try again.',
    );
  }

  /**
   * Get CIC response code for this exception
   */
  getResponseCode(): number {
    return ResponseCode.INVALID_PARAM;
  }
}
