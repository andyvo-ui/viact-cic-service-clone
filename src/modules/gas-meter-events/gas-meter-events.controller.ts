import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  HttpCode,
  HttpStatus,
  Logger,
  Query,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiParam,
  ApiBody,
  ApiQuery,
} from '@nestjs/swagger';
import { GasMeterEventsService } from './gas-meter-events.service';
import { CreateGasMeterEventDto } from './dto/create-gas-meter-event.dto';
import { UpdateGasMeterEventDto } from './dto/update-gas-meter-event.dto';
import { GasMeterEventResponseDto } from './dto/gas-meter-event-response.dto';
import { QueryGasMeterEventDto } from './dto/query-gas-meter-event.dto';
import { TransformerService } from '../../common/services/transformer.service';
import { BaseController } from '../../common/controllers/base.controller';

@ApiTags('Gas Meter Events')
@Controller('api/v1.0.0/gas-meter-events')
export class GasMeterEventsController extends BaseController {
  private readonly logger = new Logger(GasMeterEventsController.name);

  constructor(
    private readonly gasMeterEventsService: GasMeterEventsService,
    transformerService: TransformerService,
  ) {
    super(transformerService);
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Create a new gas meter event' })
  @ApiBody({ type: CreateGasMeterEventDto })
  @ApiResponse({
    status: 201,
    description: 'Gas meter event created successfully',
    type: GasMeterEventResponseDto,
  })
  @ApiResponse({
    status: 400,
    description: 'Bad request',
  })
  async create(@Body() createDto: CreateGasMeterEventDto) {
    this.logger.log(
      'POST /gas-meter-events - Create gas meter event request received',
    );
    const event = await this.gasMeterEventsService.create(createDto);
    return this.transformResponse(
      GasMeterEventResponseDto,
      event,
      'Gas meter event created successfully',
    );
  }

  @Get()
  @ApiOperation({ summary: 'Get all gas meter events with pagination' })
  @ApiQuery({
    name: 'sn',
    required: false,
    type: String,
    description: 'Filter by serial number',
  })
  @ApiQuery({
    name: 'company_code',
    required: false,
    type: String,
    description: 'Filter by company code',
  })
  @ApiQuery({
    name: 'startTime',
    required: false,
    type: String,
    example: '2025-01-01T09:00:00+08:00',
    description: 'Time range for querying data - Start time',
  })
  @ApiQuery({
    name: 'endTime',
    required: false,
    type: String,
    example: '2025-01-10T09:00:00+08:00',
    description: 'Time range for querying data - End time',
  })
  @ApiQuery({
    name: 'pageNum',
    required: false,
    type: Number,
    example: 1,
    description: 'Page number',
  })
  @ApiQuery({
    name: 'pageSize',
    required: false,
    type: Number,
    example: 10,
    description: 'Number of items displayed per page',
  })
  @ApiResponse({
    status: 200,
    description: 'Gas meter events retrieved successfully',
    schema: {
      type: 'object',
      properties: {
        code: { type: 'number', example: 10000 },
        msg: { type: 'string', example: 'success' },
        data: {
          type: 'object',
          properties: {
            list: {
              type: 'array',
              items: { $ref: '#/components/schemas/GasMeterEventResponseDto' },
            },
            totalCount: { type: 'number', example: 215 },
            pageSize: { type: 'number', example: 10 },
            pageNum: { type: 'number', example: 1 },
          },
        },
      },
    },
  })
  async findAll(@Query() query: QueryGasMeterEventDto) {
    this.logger.log(
      `GET /gas-meter-events - Get events with pagination - pageNum: ${query.pageNum}, pageSize: ${query.pageSize}`,
    );
    const result = await this.gasMeterEventsService.findAll(query);
    return this.transformPaginationResponse(GasMeterEventResponseDto, result);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get a gas meter event by ID' })
  @ApiParam({ name: 'id', type: 'string', description: 'Event ID' })
  @ApiResponse({
    status: 200,
    description: 'Gas meter event retrieved successfully',
    type: GasMeterEventResponseDto,
  })
  @ApiResponse({ status: 404, description: 'Gas meter event not found' })
  async findOne(@Param('id') id: string) {
    this.logger.log(`GET /gas-meter-events/${id} - Get event request received`);
    const event = await this.gasMeterEventsService.findOne(id);
    return this.transformResponse(
      GasMeterEventResponseDto,
      event,
      'Gas meter event retrieved successfully',
    );
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update a gas meter event' })
  @ApiParam({ name: 'id', type: 'string', description: 'Event ID' })
  @ApiBody({ type: UpdateGasMeterEventDto })
  @ApiResponse({
    status: 200,
    description: 'Gas meter event updated successfully',
    type: GasMeterEventResponseDto,
  })
  @ApiResponse({ status: 404, description: 'Gas meter event not found' })
  @ApiResponse({ status: 400, description: 'Bad request' })
  async update(
    @Param('id') id: string,
    @Body() updateDto: UpdateGasMeterEventDto,
  ) {
    this.logger.log(
      `PATCH /gas-meter-events/${id} - Update event request received`,
    );
    const event = await this.gasMeterEventsService.update(id, updateDto);
    return this.transformResponse(
      GasMeterEventResponseDto,
      event,
      'Gas meter event updated successfully',
    );
  }

  @Delete(':id')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Delete a gas meter event' })
  @ApiParam({ name: 'id', type: 'string', description: 'Event ID' })
  @ApiResponse({
    status: 200,
    description: 'Gas meter event deleted successfully',
  })
  @ApiResponse({ status: 404, description: 'Gas meter event not found' })
  async remove(@Param('id') id: string) {
    this.logger.log(
      `DELETE /gas-meter-events/${id} - Delete event request received`,
    );
    await this.gasMeterEventsService.remove(id);
  }
}
