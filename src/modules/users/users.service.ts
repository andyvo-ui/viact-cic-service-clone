import {
  Injectable,
  ConflictException,
  NotFoundException,
  Logger,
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

@Injectable()
export class UsersService {
  private readonly logger = new Logger(UsersService.name);

  constructor(
    @InjectModel(User)
    private readonly userRepository: typeof User,
    private readonly paginationService: PaginationService,
  ) {}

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
    return updatedRecord;
  }

  async remove(id: string): Promise<void> {
    const record = await this.findOne(id);
    await record.destroy();
    this.logger.log(`User with ID ${id} removed successfully`);
  }
}
