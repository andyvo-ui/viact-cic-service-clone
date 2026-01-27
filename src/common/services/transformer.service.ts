import { Injectable } from '@nestjs/common';
import { plainToInstance, ClassConstructor } from 'class-transformer';
import { Model } from 'sequelize-typescript';

/**
 * Base transformer service for converting entities to DTOs
 * This ensures only allowed fields are exposed in API responses
 */
@Injectable()
export class TransformerService {
  /**
   * Convert Sequelize model to plain object
   * @param entity Entity to convert
   * @returns Plain object
   */
  private toPlainObject<V>(entity: V): Record<string, unknown> {
    // Check if entity is a Sequelize model
    if (entity && typeof entity === 'object' && 'get' in entity) {
      const model = entity as unknown as Model;
      // Use Sequelize's get method to convert to plain object
      if (typeof model.get === 'function') {
        return model.get({ plain: true }) as Record<string, unknown>;
      }
    }
    // If already a plain object, return as is
    return entity as Record<string, unknown>;
  }

  /**
   * Transform a single entity to DTO
   * @param dtoClass The DTO class to transform to
   * @param entity The entity to transform
   * @param options Optional transformation options
   * @returns Transformed DTO instance
   */
  transformToDto<T, V>(
    dtoClass: ClassConstructor<T>,
    entity: V,
    options?: { excludeExtraneousValues?: boolean },
  ): T {
    const plainObject = this.toPlainObject(entity);
    return plainToInstance(dtoClass, plainObject, {
      excludeExtraneousValues: options?.excludeExtraneousValues ?? true,
      enableImplicitConversion: true,
      exposeDefaultValues: true, // Include fields with default values
    });
  }

  /**
   * Transform an array of entities to DTOs
   * @param dtoClass The DTO class to transform to
   * @param entities Array of entities to transform
   * @param options Optional transformation options
   * @returns Array of transformed DTO instances
   */
  transformToDtoArray<T, V>(
    dtoClass: ClassConstructor<T>,
    entities: V[],
    options?: { excludeExtraneousValues?: boolean },
  ): T[] {
    return entities.map((entity) =>
      this.transformToDto(dtoClass, entity, options),
    );
  }

  /**
   * Transform pagination result with list of entities
   * @param dtoClass The DTO class to transform to
   * @param paginationResult Pagination result containing list and metadata
   * @param options Optional transformation options
   * @returns Pagination result with transformed DTOs
   */
  transformPaginationResult<T, V>(
    dtoClass: ClassConstructor<T>,
    paginationResult: {
      list: V[];
      totalCount: number;
      pageSize: number;
      pageNum: number;
    },
    options?: { excludeExtraneousValues?: boolean },
  ): {
    list: T[];
    totalCount: number;
    pageSize: number;
    pageNum: number;
  } {
    return {
      ...paginationResult,
      list: this.transformToDtoArray(dtoClass, paginationResult.list, options),
    };
  }
}
