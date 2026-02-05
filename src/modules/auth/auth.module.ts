import { Global, Module } from '@nestjs/common';
import { HttpModule } from '@nestjs/axios';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { UmsAuthGuard } from './guards/ums-auth.guard';

@Global()
@Module({
  imports: [HttpModule],
  controllers: [AuthController],
  providers: [AuthService, UmsAuthGuard],
  exports: [AuthService, UmsAuthGuard],
})
export class AuthModule {}
