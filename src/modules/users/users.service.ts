import {
  Injectable,
  ConflictException,
  NotFoundException,
  Logger,
  OnModuleInit,
  Inject,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { FindOptions, WhereOptions } from 'sequelize';
import { User } from './entities/user.entity';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import {
  PaginationService,
  PaginationResult,
} from '../../common/services/pagination.service';
import type { IMessageQueueService } from '../../common/interfaces/message-queue.interface';

@Injectable()
export class UsersService implements OnModuleInit {
  private readonly logger = new Logger(UsersService.name);

  constructor(
    @InjectModel(User)
    private readonly userRepository: typeof User,
    private readonly paginationService: PaginationService,
    @Inject('IMessageQueueService')
    private readonly messageQueueService: IMessageQueueService,
  ) {}

  async onModuleInit(): Promise<void> {
    // Subscribe to user.create queue (with prefix from env)
    const queueName: string =
      this.messageQueueService.getQueueName('user.create');
    await this.messageQueueService.subscribe(
      {
        queue: queueName,
        // RabbitMQ specific options (may not be supported by other implementations)
        durable: true, // Queue survives broker restart
        enableRetry: true, // Enable retry logic with draft queue (RabbitMQ specific)
        maxRetryCount: 3, // Maximum 3 retry attempts before moving to draft queue (RabbitMQ specific)
        draftQueueSuffix: 'draft', // Move failed messages to user.create.draft (RabbitMQ specific)
      },
      async (message) => {
        await this.handleUserCreateMessage(message);
      },
    );
    this.logger.log(
      `Subscribed to queue: ${queueName} with retry enabled (max retry: 3, draft queue: ${queueName}.draft)`,
    );

    // Log all active subscribers (currently RabbitMQ, but abstracted via interface)
    const activeQueues = this.messageQueueService.getSubscribers();
    this.logger.log(
      `Active message queue subscribers (${activeQueues.length}): ${activeQueues.join(', ')}`,
    );
  }

  /**
   * Handle message from local.user.create queue
   */
  private async handleUserCreateMessage(message: {
    content: Buffer;
    fields: Record<string, unknown>;
    properties: Record<string, unknown>;
  }): Promise<void> {
    this.logger.log(
      `[HANDLER CALLED] Processing user create message, content length: ${message.content.length}`,
    );
    try {
      const messageContent = JSON.parse(message.content.toString()) as {
        name: string;
        email: string;
        phone: string;
      };
      this.logger.log(
        `[HANDLER] Received user create message: ${JSON.stringify(messageContent)}`,
      );

      // Validate message content
      if (!messageContent.name || !messageContent.email) {
        this.logger.error('Invalid message: name and email are required');
        throw new Error('Invalid message: name and email are required');
      }

      // Check if user already exists
      const existingUser = await this.userRepository.findOne({
        where: { email: messageContent.email },
      });

      if (existingUser) {
        this.logger.warn(
          `User with email ${messageContent.email} already exists, skipping creation`,
        );
        return;
      }

      // Create user from message
      const createUserDto: CreateUserDto = {
        name: messageContent.name,
        email: messageContent.email,
        phone: messageContent.phone,
      };

      const user = await this.create(createUserDto);
      this.logger.log(`User created from queue message with ID: ${user.id}`);
    } catch (error) {
      this.logger.error(
        `Error handling user create message: ${(error as Error).message}`,
        error instanceof Error ? error.stack : undefined,
      );
      throw error;
    }
  }

  async findAll(options?: FindOptions): Promise<User[]> {
    const records = await this.userRepository.findAll(options);
    return records;
  }

  async findAllPaginated(
    pageNum: number = 1,
    pageSize: number = 10,
    startTime?: string,
    endTime?: string,
    additionalWhere?: WhereOptions,
    orderBy: [string, 'ASC' | 'DESC'] = ['createdAt', 'DESC'],
  ): Promise<PaginationResult<User>> {
    return this.paginationService.paginate<User>(
      this.userRepository,
      {
        pageNum,
        pageSize,
        startTime,
        endTime,
        additionalWhere,
        orderBy,
      },
      'user',
    );
  }

  async findOne(id: string): Promise<User> {
    const record = await this.userRepository.findByPk(id);

    if (!record) {
      this.logger.warn(`User with ID ${id} not found`);
      throw new NotFoundException(`User with ID ${id} not found`);
    }

    return record;
  }

  async create(createUserDto: CreateUserDto): Promise<User> {
    const existingUser = await this.userRepository.findOne({
      where: { email: createUserDto.email },
    });

    if (existingUser) {
      this.logger.warn(`User with email ${createUserDto.email} already exists`);
      throw new ConflictException('User with this email already exists');
    }

    // eslint-disable-next-line @typescript-eslint/no-unsafe-argument, @typescript-eslint/no-explicit-any
    const record = await this.userRepository.create(createUserDto as any);
    this.logger.log(`User created successfully with ID: ${record.id}`);
    return record;
  }

  async update(id: string, updateUserDto: UpdateUserDto): Promise<User> {
    const user = await this.findOne(id);

    if (updateUserDto.email && updateUserDto.email !== user.email) {
      const existingUser = await this.userRepository.findOne({
        where: { email: updateUserDto.email },
      });

      if (existingUser) {
        this.logger.warn(`Email ${updateUserDto.email} is already in use`);
        throw new ConflictException('Email is already in use');
      }
    }

    await user.update(updateUserDto);
    // Fetch updated record from database to ensure we have the latest data
    const updatedRecord = await this.findOne(id);
    this.logger.log(`User with ID ${id} updated successfully`);

    // Publish update message to queue
    try {
      const routingKey: string =
        this.messageQueueService.getQueueName('user.update');
      await this.messageQueueService.publish(
        {
          id: updatedRecord.id,
          name: updatedRecord.name,
          email: updatedRecord.email,
          phone: updatedRecord.phone,
          isActive: updatedRecord.isActive,
          updatedAt: updatedRecord.updatedAt,
        },
        {
          routingKey,
        },
      );
      this.logger.log(`Published user update message to queue: ${routingKey}`);
    } catch (error) {
      // Log error but don't fail the update operation
      this.logger.error(
        `Failed to publish user update message: ${(error as Error).message}`,
      );
    }

    return updatedRecord;
  }

  async remove(id: string): Promise<void> {
    const record = await this.findOne(id);
    await record.destroy();
    this.logger.log(`User with ID ${id} removed successfully`);
  }
}
