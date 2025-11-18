/**
 * Response Code Constants
 * Based on CIC API specification
 */
export enum ResponseCode {
  SUCCESS = 10000,
  BAD_REQUEST = 40000,
  UNAUTHORIZED = 40100,
  FORBIDDEN = 40300,
  NOT_FOUND = 40400,
  PAYLOAD_TOO_LARGE = 41300,
  TOO_MANY_REQUESTS = 42900,
  INTERNAL_SERVER_ERROR = 50000,
}

/**
 * Map HTTP status code to response code
 */
export function mapHttpStatusToResponseCode(httpStatus: number): number {
  switch (httpStatus) {
    case 200:
    case 201:
    case 204:
      return 10000;
    case 400:
      return ResponseCode.BAD_REQUEST; // Bad Request
    case 401:
      return ResponseCode.UNAUTHORIZED; // Unauthorized
    case 403:
      return ResponseCode.FORBIDDEN; // Forbidden
    case 404:
      return ResponseCode.NOT_FOUND; // Not Found
    case 413:
      return ResponseCode.PAYLOAD_TOO_LARGE; // Payload Too Large
    case 429:
      return ResponseCode.TOO_MANY_REQUESTS; // Too Many Requests
    case 500:
      return ResponseCode.INTERNAL_SERVER_ERROR; // Internal Server Error
    default:
      return ResponseCode.INTERNAL_SERVER_ERROR; // Default to Internal Server Error
  }
}
