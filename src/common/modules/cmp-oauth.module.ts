import { Global, Module } from '@nestjs/common';
import { CmpOAuthService } from '../services/cmp-oauth.service';

/**
 * CMP OAuth Module
 * Global module that provides a singleton instance of CmpOAuthService
 * for OAuth 2.0 client_credentials authentication
 *
 * This module ensures only one instance of CmpOAuthService exists in the entire server,
 * allowing shared token cache across all API calls.
 */
@Global()
@Module({
  providers: [CmpOAuthService],
  exports: [CmpOAuthService],
})
export class CmpOAuthModule {}
