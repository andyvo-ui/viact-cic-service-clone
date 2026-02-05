import { Controller, Get, Param, Res } from '@nestjs/common';
import type { Response } from 'express';
import * as path from 'path';

/**
 * Controller to expose Jest HTML e2e test report via HTTP.
 *
 * Serves the generated report at `GET /api/v1/reports/e2e` and
 * exposes the bundled assets under
 * `GET /api/v1/reports/jest-html-reporters-attach/e2e-report/*`.
 */
@Controller('api/v1/reports')
export class E2eReportController {
  @Get('e2e')
  getE2eReport(@Res() res: Response): void {
    const filePath = path.resolve(process.cwd(), 'reports', 'e2e-report.html');
    res.sendFile(filePath);
  }

  @Get('jest-html-reporters-attach/e2e-report/:filename')
  getE2eReportAsset(
    @Param('filename') filename: string,
    @Res() res: Response,
  ): void {
    const safeFileName = path.basename(filename);
    const assetPath = path.resolve(
      process.cwd(),
      'reports',
      'jest-html-reporters-attach',
      'e2e-report',
      safeFileName,
    );
    res.sendFile(assetPath);
  }
}
