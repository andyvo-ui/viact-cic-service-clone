import {
  Body,
  Controller,
  ParseArrayPipe,
  Patch,
} from '@nestjs/common';
import { ApiBody, ApiOperation, ApiTags } from '@nestjs/swagger';
import { AlertsService } from './alerts.service';
import { AlertUpdateRequestDto } from './dto/alert-update-request.dto';

@ApiTags('Alerts')
@Controller('api/v1/alerts')
export class AlertsController {
  constructor(private readonly alertsService: AlertsService) { }

  @Patch()
  @ApiOperation({
    summary: 'Alert-005 CMP Push Alert Status to Solution Vendor'
  })
  @ApiBody({ type: [AlertUpdateRequestDto] })
  async patchAlerts(
    @Body(new ParseArrayPipe({ items: AlertUpdateRequestDto })) alerts: AlertUpdateRequestDto[]
  ): Promise<{ code: number; msg: string; data: null }> {
    // Throw error if one of the alerts does not exist
    await this.alertsService.verifyAlertsExistAndUpdate(alerts);

    return {
      code: 10000,
      msg: 'success',
      data: null,
    };
  }
}

