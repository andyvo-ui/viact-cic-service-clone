import { Test, TestingModule } from '@nestjs/testing';
import { getModelToken } from '@nestjs/sequelize';
import { ConflictException, NotFoundException } from '@nestjs/common';
import { UsersService } from './users.service';
import { User } from './entities/user.entity';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { PaginationService } from '../../common/services/pagination.service';

interface MockUserRepository {
  create: jest.Mock;
  findAll: jest.Mock;
  findOne: jest.Mock;
  findByPk: jest.Mock;
  findAndCountAll: jest.Mock;
}

describe('UsersService', () => {
  let service: UsersService;
  let mockUserRepository: MockUserRepository;

  const mockUser = {
    id: '01234567-89ab-7def-0123-456789abcdef',
    name: 'John Doe',
    email: 'john@example.com',
    phone: '1234567890',
    isActive: true,
    createdAt: new Date(),
    updatedAt: new Date(),
    deletedAt: null,
    update: jest.fn(),
    destroy: jest.fn(),
  };

  beforeEach(async () => {
    mockUserRepository = {
      create: jest.fn(),
      findAll: jest.fn(),
      findOne: jest.fn(),
      findByPk: jest.fn(),
      findAndCountAll: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UsersService,
        PaginationService,
        {
          provide: getModelToken(User),
          useValue: mockUserRepository,
        },
      ],
    }).compile();

    service = module.get<UsersService>(UsersService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('create', () => {
    it('should create a new user', async () => {
      const createUserDto: CreateUserDto = {
        name: 'John Doe',
        email: 'john@example.com',
        phone: '1234567890',
      };

      mockUserRepository.findOne.mockResolvedValue(null);
      mockUserRepository.create.mockResolvedValue(mockUser);

      const result = await service.create(createUserDto);

      expect(result).toEqual(mockUser);
      expect(mockUserRepository.findOne).toHaveBeenCalledWith({
        where: { email: createUserDto.email },
      });
      expect(mockUserRepository.create).toHaveBeenCalledWith(createUserDto);
    });

    it('should throw ConflictException if email already exists', async () => {
      const createUserDto: CreateUserDto = {
        name: 'John Doe',
        email: 'john@example.com',
      };

      mockUserRepository.findOne.mockResolvedValue(mockUser);

      await expect(service.create(createUserDto)).rejects.toThrow(
        ConflictException,
      );
    });
  });

  describe('findAll', () => {
    it('should return an array of users', async () => {
      const mockUsers = [mockUser];
      mockUserRepository.findAll.mockResolvedValue(mockUsers);

      const result = await service.findAll();

      expect(result).toEqual(mockUsers);
      expect(mockUserRepository.findAll).toHaveBeenCalled();
    });
  });

  describe('findAllPaginated', () => {
    it('should return paginated users', async () => {
      const mockUsers = [mockUser];
      const mockPaginationResult = {
        rows: mockUsers,
        count: 1,
      };
      mockUserRepository.findAndCountAll.mockResolvedValue(
        mockPaginationResult,
      );

      const result = await service.findAllPaginated(1, 10);

      expect(result).toEqual({
        list: mockUsers,
        totalCount: 1,
        pageSize: 10,
        pageNum: 1,
      });
      expect(mockUserRepository.findAndCountAll).toHaveBeenCalledWith({
        where: undefined,
        limit: 10,
        offset: 0,
        order: [['createdAt', 'DESC']],
      });
    });

    it('should return paginated users with time range filter', async () => {
      const mockUsers = [mockUser];
      const mockPaginationResult = {
        rows: mockUsers,
        count: 1,
      };
      mockUserRepository.findAndCountAll.mockResolvedValue(
        mockPaginationResult,
      );

      const startTime = '2025-01-01T00:00:00Z';
      const endTime = '2025-01-31T23:59:59Z';

      const result = await service.findAllPaginated(1, 10, startTime, endTime);

      expect(result).toEqual({
        list: mockUsers,
        totalCount: 1,
        pageSize: 10,
        pageNum: 1,
      });
      expect(mockUserRepository.findAndCountAll).toHaveBeenCalledWith(
        expect.objectContaining({
          limit: 10,
          offset: 0,
          order: [['createdAt', 'DESC']],
        }),
      );
    });

    it('should calculate correct offset for page 2', async () => {
      const mockUsers = [mockUser];
      const mockPaginationResult = {
        rows: mockUsers,
        count: 15,
      };
      mockUserRepository.findAndCountAll.mockResolvedValue(
        mockPaginationResult,
      );

      const result = await service.findAllPaginated(2, 10);

      expect(result).toEqual({
        list: mockUsers,
        totalCount: 15,
        pageSize: 10,
        pageNum: 2,
      });
      expect(mockUserRepository.findAndCountAll).toHaveBeenCalledWith({
        where: undefined,
        limit: 10,
        offset: 10, // (pageNum - 1) * pageSize = (2 - 1) * 10 = 10
        order: [['createdAt', 'DESC']],
      });
    });
  });

  describe('findOne', () => {
    it('should return a user by id', async () => {
      mockUserRepository.findByPk.mockResolvedValue(mockUser);

      const userId = '01234567-89ab-7def-0123-456789abcdef';
      const result = await service.findOne(userId);

      expect(result).toEqual(mockUser);
      expect(mockUserRepository.findByPk).toHaveBeenCalledWith(userId);
    });

    it('should throw NotFoundException if user not found', async () => {
      mockUserRepository.findByPk.mockResolvedValue(null);

      await expect(
        service.findOne('00000000-0000-7000-0000-000000000000'),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('update', () => {
    it('should update a user', async () => {
      const updateUserDto: UpdateUserDto = {
        name: 'Jane Doe',
      };

      mockUserRepository.findByPk.mockResolvedValue(mockUser);
      mockUser.update.mockResolvedValue({ ...mockUser, ...updateUserDto });

      const userId = '01234567-89ab-7def-0123-456789abcdef';
      await service.update(userId, updateUserDto);

      expect(mockUser.update).toHaveBeenCalledWith(updateUserDto);
    });

    it('should throw ConflictException if new email already exists', async () => {
      const updateUserDto: UpdateUserDto = {
        email: 'existing@example.com',
      };

      const userId = '01234567-89ab-7def-0123-456789abcdef';
      const anotherUser = {
        ...mockUser,
        id: '00000000-0000-7000-0000-000000000001',
        email: 'existing@example.com',
      };
      mockUserRepository.findByPk.mockResolvedValue(mockUser);
      mockUserRepository.findOne.mockResolvedValue(anotherUser);

      await expect(service.update(userId, updateUserDto)).rejects.toThrow(
        ConflictException,
      );
    });
  });

  describe('remove', () => {
    it('should remove a user', async () => {
      const userId = '01234567-89ab-7def-0123-456789abcdef';
      mockUserRepository.findByPk.mockResolvedValue(mockUser);

      await service.remove(userId);

      expect(mockUser.destroy).toHaveBeenCalled();
    });

    it('should throw NotFoundException if user not found', async () => {
      mockUserRepository.findByPk.mockResolvedValue(null);

      await expect(
        service.remove('00000000-0000-7000-0000-000000000000'),
      ).rejects.toThrow(NotFoundException);
    });
  });
});
