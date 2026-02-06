import { SetMetadata } from '@nestjs/common';

export const UMS_AUTH_BYPASS_KEY = 'umsAuthBypass';

export const BypassUmsAuth = (): ReturnType<typeof SetMetadata> =>
  SetMetadata(UMS_AUTH_BYPASS_KEY, true);
