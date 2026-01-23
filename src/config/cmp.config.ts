import { registerAs } from '@nestjs/config';

export default registerAs('cmp', () => ({
  clientId: process.env.CMP_VENDOR_CLIENT_ID || '',
  clientSecret: process.env.CMP_VENDOR_CLIENT_SECRET || '',
  grantType: process.env.CMP_VENDOR_GRANT_TYPE || 'client_credentials',
  domain: process.env.CMP_VENDOR_DOMAIN || '',
  redirectUrl: process.env.CMP_VENDOR_REDIRECT_URL || '',
  // Token refresh threshold: refresh token when it has less than 5 minutes remaining
  refreshThresholdSeconds: 300, // 5 minutes
  authorizeUrl:
    process.env.CMP_VENDOR_AUTHORIZE_URL ||
    'https://ums-ai-dev.viact.net/api/v1/clients/token',
}));
