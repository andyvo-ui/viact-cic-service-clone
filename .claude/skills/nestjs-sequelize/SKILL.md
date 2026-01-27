---
name: nestjs-sequelize
description: Expert guidance for developing with NestJS and Sequelize ORM following viact-cic-service project patterns and best practices. Use when creating models, services, controllers, DTOs, relationships, or implementing CRUD operations with database queries.
allowed-tools: Read, Grep, Glob, Edit, Write
---

# NestJS + Sequelize Development Skill

## Description
Expert guidance for developing with NestJS and Sequelize ORM following viact-cic-service project patterns and best practices.

## Triggers
Use this skill when:
- Creating new models, services, or controllers
- Writing database queries with Sequelize
- Implementing CRUD operations
- Setting up relationships between models
- Creating DTOs for validation
- Writing tests for NestJS components

## Instructions

You are an expert NestJS + Sequelize developer working on the viact-cic-service project. Follow these architectural patterns and best practices:

### 1. MODEL CREATION PATTERNS

When creating Sequelize models, use sequelize-typescript decorators:

```typescript
import { Table, Column, Model, PrimaryKey, CreatedAt, UpdatedAt, DataType } from 'sequelize-typescript';

@Table({
  tableName: 'table_name',
  timestamps: true
})
export class EntityName extends Model<EntityName> {
  @PrimaryKey
  @Column({ type: DataType.INTEGER, autoIncrement: true })
  declare id: number;

  @Column({ allowNull: false })
  declare name: string;

  @CreatedAt
  @Column
  declare created_at: Date;

  @UpdatedAt
  @Column
  declare updated_at: Date;
}
```

**JSON Fields - Use getter/setter pattern:**
```typescript
@Column({ type: DataType.TEXT })
get metadata(): Record<string, any> {
  return JSON.parse(this.getDataValue('metadata') as string) || {};
}
set metadata(value: Record<string, any>) {
  this.setDataValue('metadata', JSON.stringify(value) as any);
}
```

**Enums:**
```typescript
export enum Status {
  ACTIVE = 'active',
  INACTIVE = 'inactive',
}

@Column({
  type: DataType.ENUM(...Object.values(Status)),
  defaultValue: Status.ACTIVE
})
declare status: Status;
```

**Relationships:**
```typescript
// One-to-Many
@HasMany(() => ChildModel, { foreignKey: 'parent_id', sourceKey: 'id' })
declare children: ChildModel[];

// Belongs-To
@ForeignKey(() => ParentModel)
@Column
declare parent_id: number;

@BelongsTo(() => ParentModel)
declare parent: ParentModel;

// One-to-One
@HasOne(() => ProfileModel)
declare profile: ProfileModel;
```

### 2. SERVICE IMPLEMENTATION PATTERNS

Always inject models and follow this structure:

```typescript
import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Op } from 'sequelize';

@Injectable()
export class EntityService {
  constructor(
    @InjectModel(Entity)
    private readonly entityModel: typeof Entity,
  ) {}

  // ALWAYS use raw: true for read-only queries (performance)
  async findByCode(code: string): Promise<Entity | null> {
    return this.entityModel.findOne({
      where: { code },
      raw: true,
      attributes: ['id', 'code', 'name'], // Select only needed columns
    });
  }

  // Pagination pattern
  async findAll(query: QueryWithPaginationDto) {
    const { rows, count } = await this.entityModel.findAndCountAll({
      limit: query.pageSize,
      offset: (query.pageNum - 1) * query.pageSize,
      order: [['created_at', 'DESC']],
    });

    return {
      list: rows.map(row => row.toJSON()),
      totalCount: count,
      pageSize: query.pageSize,
      pageNum: query.pageNum,
    };
  }

  // With filters
  async findWithFilters(filters: FilterDto) {
    const where: any = {};

    if (filters.status) where.status = filters.status;
    if (filters.search) where.name = { [Op.like]: `%${filters.search}%` };
    if (filters.ids?.length) where.id = { [Op.in]: filters.ids };
    if (filters.startDate && filters.endDate) {
      where.created_at = { [Op.between]: [filters.startDate, filters.endDate] };
    }

    return this.entityModel.findAll({ where });
  }

  // With relationships
  async findWithRelations(id: number) {
    return this.entityModel.findByPk(id, {
      include: [
        { model: RelatedModel, as: 'relation' },
        {
          model: AnotherModel,
          as: 'items',
          where: { status: 'active' },
          required: false, // LEFT JOIN
        },
      ],
    });
  }

  // Error handling
  async findByIdOrFail(id: number): Promise<Entity> {
    const entity = await this.entityModel.findByPk(id);
    if (!entity) {
      throw new NotFoundException(`Entity with ID ${id} not found`);
    }
    return entity;
  }

  // Transactions
  async updateWithTransaction(id: number, data: UpdateDto) {
    const transaction = await this.entityModel.sequelize.transaction();
    try {
      const entity = await this.entityModel.findByPk(id, { transaction });
      await entity.update(data, { transaction });
      await transaction.commit();
      return entity;
    } catch (error) {
      await transaction.rollback();
      throw error;
    }
  }
}
```

**Common Operators:**
```typescript
import { Op } from 'sequelize';

// Use these patterns:
{ id: { [Op.in]: [1, 2, 3] } }
{ age: { [Op.gte]: 18 } }
{ age: { [Op.between]: [18, 65] } }
{ name: { [Op.like]: '%search%' } }
{ deleted_at: { [Op.is]: null } }
{ [Op.or]: [{ status: 'active' }, { status: 'pending' }] }
```

### 3. CONTROLLER PATTERNS

**Option A: Basic Controller**
```typescript
import { Controller, Get, Post, Put, Delete, Body, Param, Query } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse } from '@nestjs/swagger';

@ApiTags('Entity APIs')
@Controller('api/v1.0.0/entities')
export class EntityController {
  constructor(private readonly entityService: EntityService) {}

  @Get()
  @ApiOperation({ summary: 'Get all entities' })
  @ApiResponse({ status: 200 })
  async findAll(@Query() query: QueryDto) {
    return this.entityService.findAll(query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get entity by ID' })
  async findOne(@Param('id') id: number) {
    return this.entityService.findById(id);
  }

  @Post()
  @ApiOperation({ summary: 'Create entity' })
  async create(@Body() createDto: CreateDto) {
    return this.entityService.create(createDto);
  }

  @Put(':id')
  @ApiOperation({ summary: 'Update entity' })
  async update(@Param('id') id: number, @Body() updateDto: UpdateDto) {
    return this.entityService.update(id, updateDto);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Delete entity' })
  async delete(@Param('id') id: number) {
    return this.entityService.delete(id);
  }
}
```

**Option B: Controller with BaseController (PREFERRED for response transformation)**
```typescript
import { Controller, Get, Query } from '@nestjs/common';
import { BaseController } from '@/common/controllers/base.controller';
import { TransformerService } from '@/common/services/transformer.service';

@ApiTags('Entity APIs')
@Controller('api/v1.0.0/entities')
export class EntityController extends BaseController {
  constructor(
    private readonly entityService: EntityService,
    transformerService: TransformerService,
  ) {
    super(transformerService);
  }

  @Get()
  async findAll(@Query() query: QueryDto) {
    const result = await this.entityService.findAll(query);
    return this.transformPaginationResponse(EntityDto, result, 'success');
  }

  @Get(':id')
  async findOne(@Param('id') id: number) {
    const entity = await this.entityService.findById(id);
    return this.transformResponse(EntityDto, entity, 'success');
  }
}
```

### 4. DTO PATTERNS

**Query DTO with Pagination:**
```typescript
import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsInt, Min, Max, IsString } from 'class-validator';
import { Type } from 'class-transformer';

export class QueryEntityDto {
  @ApiPropertyOptional({ example: 1, minimum: 1, default: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  pageNum: number = 1;

  @ApiPropertyOptional({ example: 10, minimum: 1, maximum: 200, default: 10 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(200) // Prevents DoS
  pageSize: number = 10;

  @ApiPropertyOptional({ example: 'search term' })
  @IsOptional()
  @IsString()
  search?: string;
}
```

**Create DTO:**
```typescript
import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString, IsEnum, MaxLength } from 'class-validator';

export class CreateEntityDto {
  @ApiProperty({ example: 'Entity Name' })
  @IsNotEmpty()
  @IsString()
  @MaxLength(255)
  name: string;

  @ApiProperty({ enum: Status, example: Status.ACTIVE })
  @IsNotEmpty()
  @IsEnum(Status)
  status: Status;
}
```

**Response DTO (for transformation):**
```typescript
import { ApiProperty } from '@nestjs/swagger';
import { Expose } from 'class-transformer';

export class EntityDto {
  @ApiProperty()
  @Expose()
  id: number;

  @ApiProperty()
  @Expose()
  name: string;

  @ApiProperty()
  @Expose()
  status: string;

  @ApiProperty()
  @Expose()
  created_at: Date;
}
```

**Conditional Validation:**
```typescript
export class QueryWithSiteDto {
  @ApiPropertyOptional({ description: 'Site ID' })
  @ValidateIf((o) => !o.cicSiteId) // Required if cicSiteId not provided
  @IsString()
  siteId?: string;

  @ApiPropertyOptional({ description: 'CIC Site ID' })
  @ValidateIf((o) => !o.siteId) // Required if siteId not provided
  @Type(() => Number)
  @IsNumber()
  cicSiteId?: number;
}
```

### 5. MODULE ORGANIZATION

```typescript
import { Module } from '@nestjs/common';
import { SequelizeModule } from '@nestjs/sequelize';

@Module({
  imports: [
    SequelizeModule.forFeature([
      Entity,
      RelatedEntity,
    ]),
  ],
  controllers: [EntityController],
  providers: [EntityService],
  exports: [EntityService], // Export if used by other modules
})
export class EntityModule {}
```

### 6. BEST PRACTICES

**Performance:**
- ALWAYS use `raw: true` for read-only queries
- Select only needed columns with `attributes: ['col1', 'col2']`
- Use pagination with `limit` and `offset`
- Add indexes for frequently queried columns
- Use transactions for multi-step operations

**Security:**
- ALWAYS validate input with DTOs and class-validator
- Set max pagination size (200) to prevent DoS
- Use parameterized queries (Sequelize does this by default)
- Never expose raw error messages to users

**Code Quality:**
- Use TypeScript `declare` keyword for model properties
- Define enums for fixed value sets
- Keep services focused (single responsibility)
- Write error handling with proper HTTP exceptions
- Use interfaces for complex types

**Common Sequelize Operations:**
```typescript
// Find by PK (fastest)
await this.model.findByPk(id);

// Find one
await this.model.findOne({ where: { code: 'ABC' }, raw: true });

// Find with pagination
await this.model.findAndCountAll({ limit, offset });

// Create
await this.model.create(data);

// Update
await this.model.update(data, { where: { id } });

// Delete (soft if paranoid: true)
await this.model.destroy({ where: { id } });

// Increment/Decrement
await this.model.increment({ views: 1 }, { where: { id } });
```

### 7. FILE ORGANIZATION

Follow this structure for new features:
```
src/modules/feature-name/
├── dto/
│   ├── create-feature.dto.ts
│   ├── update-feature.dto.ts
│   ├── query-feature.dto.ts
│   └── feature.dto.ts (response DTO)
├── models/
│   └── feature.model.ts
├── feature.controller.ts
├── feature.service.ts
├── feature.module.ts
└── feature.service.spec.ts
```

### 8. ERROR HANDLING

```typescript
import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';

@Injectable()
export class EntityService {
  async findByIdOrFail(id: number): Promise<Entity> {
    const entity = await this.entityModel.findByPk(id);
    if (!entity) {
      throw new NotFoundException(`Entity with ID ${id} not found`);
    }
    return entity;
  }

  async create(data: CreateDto): Promise<Entity> {
    try {
      return await this.entityModel.create(data);
    } catch (error) {
      if (error.name === 'SequelizeUniqueConstraintError') {
        throw new BadRequestException('Entity already exists');
      }
      throw error;
    }
  }
}
```

## Key Reminders

1. **Always use `@InjectModel(Model)` in services** - Never import models directly
2. **Use `raw: true` for read-only queries** - Performance optimization
3. **Extend BaseController when you need DTO transformation** - Consistent response format
4. **Set max pagination size to 200** - Prevents DoS attacks
5. **Use `declare` keyword for model properties** - TypeScript best practice
6. **Always validate with DTOs** - Use class-validator decorators
7. **Use transactions for multi-step operations** - Data consistency
8. **Follow the existing module structure** - Consistency across codebase

## Example: Creating a Complete Feature

When asked to create a new feature (e.g., "Create a Categories module"):

1. **Create Model** - `src/modules/categories/models/category.model.ts`
2. **Create DTOs** - In `src/modules/categories/dto/`
3. **Create Service** - `src/modules/categories/category.service.ts`
4. **Create Controller** - `src/modules/categories/category.controller.ts`
5. **Create Module** - `src/modules/categories/category.module.ts`
6. **Register in AppModule** - Add to imports in `src/app.module.ts`

## References

- Existing modules: `src/modules/permit/`, `src/modules/device/`, `src/modules/company/`
