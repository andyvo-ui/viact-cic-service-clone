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
import { UsersService } from './users.service';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { UserResponseDto } from './dto/user-response.dto';
import { QueryWithTimeAndPaginationDto } from '../../common/dto/pagination-query.dto';
import { TransformerService } from '../../common/services/transformer.service';
import { BaseController } from '../../common/controllers/base.controller';

@ApiTags('Users')
@Controller('api/v1.0.0/users')
export class UsersController extends BaseController {
  private readonly logger = new Logger(UsersController.name);

  constructor(
    private readonly usersService: UsersService,
    transformerService: TransformerService,
  ) {
    super(transformerService);
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Create a new user' })
  @ApiBody({ type: CreateUserDto })
  @ApiResponse({
    status: 201,
    description: 'User created successfully',
    type: UserResponseDto,
  })
  @ApiResponse({
    status: 409,
    description: 'User with this email already exists',
  })
  async create(@Body() createUserDto: CreateUserDto) {
    this.logger.log('POST /users - Create user request received');
    const user = await this.usersService.create(createUserDto);
    return this.transformResponse(
      UserResponseDto,
      user,
      'User created successfully',
    );
  }

  @Get()
  @ApiOperation({ summary: 'Get all users with pagination' })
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
    description: 'Users retrieved successfully',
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
              items: { $ref: '#/components/schemas/UserResponseDto' },
            },
            totalCount: { type: 'number', example: 215 },
            pageSize: { type: 'number', example: 10 },
            pageNum: { type: 'number', example: 1 },
          },
        },
      },
    },
  })
  async findAll(@Query() query: QueryWithTimeAndPaginationDto) {
    this.logger.log(
      `GET /users - Get users with pagination - pageNum: ${query.pageNum}, pageSize: ${query.pageSize}, startTime: ${query.startTime}, endTime: ${query.endTime}`,
    );
    const result = await this.usersService.findAllPaginated(
      query.pageNum,
      query.pageSize,
      query.startTime,
      query.endTime,
    );
    return this.transformPaginationResponse(UserResponseDto, result);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get a user by ID' })
  @ApiParam({ name: 'id', type: 'string', description: 'User ID (UUID v7)' })
  @ApiResponse({
    status: 200,
    description: 'User retrieved successfully',
    type: UserResponseDto,
  })
  @ApiResponse({ status: 404, description: 'User not found' })
  async findOne(@Param('id') id: string) {
    this.logger.log(`GET /users/${id} - Get user request received`);
    const user = await this.usersService.findOne(id);
    return this.transformResponse(
      UserResponseDto,
      user,
      'User retrieved successfully',
    );
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update a user' })
  @ApiParam({ name: 'id', type: 'string', description: 'User ID (UUID v7)' })
  @ApiBody({ type: UpdateUserDto })
  @ApiResponse({
    status: 200,
    description: 'User updated successfully',
    type: UserResponseDto,
  })
  @ApiResponse({ status: 404, description: 'User not found' })
  @ApiResponse({ status: 409, description: 'Email is already in use' })
  async update(@Param('id') id: string, @Body() updateUserDto: UpdateUserDto) {
    this.logger.log(`PATCH /users/${id} - Update user request received`);
    const user = await this.usersService.update(id, updateUserDto);
    return this.transformResponse(
      UserResponseDto,
      user,
      'User updated successfully',
    );
  }

  @Delete(':id')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Delete a user' })
  @ApiParam({ name: 'id', type: 'string', description: 'User ID (UUID v7)' })
  @ApiResponse({ status: 200, description: 'User deleted successfully' })
  @ApiResponse({ status: 404, description: 'User not found' })
  async remove(@Param('id') id: string) {
    this.logger.log(`DELETE /users/${id} - Delete user request received`);
    await this.usersService.remove(id);
  }
}
