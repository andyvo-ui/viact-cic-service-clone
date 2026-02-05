import { applyDecorators, SetMetadata, UseGuards } from '@nestjs/common';
import { ApiSecurity, ApiUnauthorizedResponse } from '@nestjs/swagger';
import { ScopeGuard } from '../guards/scope.guard';
import { UmsAuthGuard } from '../guards/ums-auth.guard';

export const META_SCOPES = Symbol.for('__scopes__');

export function Auth(
  scopes?: string[],
): (
  target: unknown,
  propertyKey?: string | symbol,
  descriptor?: TypedPropertyDescriptor<unknown>,
) => void {
  return applyDecorators(
    SetMetadata(META_SCOPES, typeof scopes?.[0] === 'string' ? scopes : []),
    UseGuards(UmsAuthGuard, ScopeGuard),
    ApiSecurity('JWT-auth'),
    ApiUnauthorizedResponse({ description: 'Unauthorized' }),
  );
}
