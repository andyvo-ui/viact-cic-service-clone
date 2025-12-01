import { DotAiService } from '../services/dot-ai.service';
import { DynamicModule, Global } from '@nestjs/common';
import { CmpOAuthService } from '../services/cmp-oauth.service';

@Global()
export class CommonModule {
  static forRoot(): DynamicModule {
    return {
      module: CommonModule,
      providers: [CmpOAuthService, DotAiService],
      exports: [CmpOAuthService, DotAiService],
    };
  }
}
