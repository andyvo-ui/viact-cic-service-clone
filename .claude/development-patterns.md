# Development Patterns

## Overview

Use these patterns when creating or modifying feature modules, models, services, DTOs, and Sequelize usage so code stays consistent and performant.

## Creating a New Feature Module

### 1. Structure

Under `src/modules/feature-name/`:

```
feature-name/
├── dto/
│   ├── create-feature.dto.ts
│   ├── update-feature.dto.ts
│   ├── query-feature.dto.ts
│   └── feature.dto.ts (response DTO)
├── models/
│   └── feature.model.ts
├── services/
│   └── feature.service.ts (if complex)
├── feature.controller.ts
├── feature.service.ts
└── feature.module.ts
```

### 2. Model (use `declare`)

```typescript
@Table({ tableName: 'table_name', timestamps: true })
export class Feature extends Model<Feature> {
  @PrimaryKey
  @Column({ type: DataType.INTEGER, autoIncrement: true })
  declare id: number;

  @Column({ allowNull: false })
  declare name: string;
}
```

### 3. Service (model injection)

```typescript
@Injectable()
export class FeatureService {
  constructor(
    @InjectModel(Feature)
    private readonly featureModel: typeof Feature,
  ) {}

  async findAll(query: QueryDto) {
    return this.featureModel.findAndCountAll({
      limit: query.pageSize,
      offset: (query.pageNum - 1) * query.pageSize,
      raw: true,
      attributes: ['id', 'name'],
    });
  }
}
```

### 4. Module registration

```typescript
@Module({
  imports: [
    SequelizeModule.forFeature([Feature]),
    // DO NOT import global modules
  ],
  controllers: [FeatureController],
  providers: [FeatureService],
  exports: [FeatureService],
})
export class FeatureModule {}
```

### 5. AppModule

Add `FeatureModule` to `imports` only; do not re-import ConfigModule, MessageQueueModule, CommonModule, ClickHouseModule.

## Relationships

### One-to-Many

```typescript
// Parent
@HasMany(() => ChildModel, { foreignKey: 'parent_id', sourceKey: 'id' })
declare children: ChildModel[];

// Child
@ForeignKey(() => ParentModel)
@Column
declare parent_id: number;

@BelongsTo(() => ParentModel, { foreignKey: 'parent_id', targetKey: 'id' })
declare parent: ParentModel;
```

### Eager loading

```typescript
const result = await this.model.findByPk(id, {
  include: [
    { model: RelatedModel, as: 'relation' },
    {
      model: AnotherModel,
      as: 'items',
      where: { status: 'active' },
      required: false,
    },
  ],
});
```

## DTO Validation

### Pagination query

```typescript
export class QueryDto {
  @ApiPropertyOptional({ example: 1, minimum: 1, default: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  pageNum: number = 1;

  @ApiPropertyOptional({ example: 10, minimum: 1, maximum: 200 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(200)
  pageSize: number = 10;
}
```

### Conditional validation

```typescript
export class QueryWithSiteDto {
  @ValidateIf((o) => !o.cicSiteId)
  @IsString()
  siteId?: string;

  @ValidateIf((o) => !o.siteId)
  @Type(() => Number)
  @IsNumber()
  cicSiteId?: number;
}
```

## Sequelize Operations

- **By PK:** `await this.model.findByPk(id);`
- **One with conditions:** `findOne({ where: { code: 'ABC' }, raw: true, attributes: ['id', 'name'] })`
- **Pagination:** `findAndCountAll({ where, limit, offset: (pageNum - 1) * pageSize, order: [['created_at', 'DESC']] })`
- **Operators:** `import { Op } from 'sequelize';` — e.g. `Op.in`, `Op.gte`, `Op.lte`, `Op.like`, `Op.between`
- **Transactions:** create with `this.model.sequelize.transaction()`, then `commit()` / `rollback()` in try/catch

Use `raw: true` and explicit `attributes` for read-only queries when possible.

## Performance

1. Use `raw: true` for read-only queries.
2. Select only needed columns with `attributes`.
3. Cap pagination (e.g. max 200) to limit DoS risk.
4. Index frequently queried columns.
5. Use transactions for multi-step writes.
6. Use Redis/caching where appropriate for hot data.
