import { DotAiService } from '../services/dot-ai.service';
import { DynamicModule, Global } from '@nestjs/common';

@Global()
export class CommonModule {
  static forRoot(): DynamicModule {
    return {
      module: CommonModule,
      providers: [DotAiService],
      exports: [DotAiService],
    };
  }
}
