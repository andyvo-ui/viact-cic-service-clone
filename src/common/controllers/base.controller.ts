import { ClassConstructor } from 'class-transformer';
import { TransformerService } from '../services/transformer.service';
import type { McpClient } from 'src/modules/auth/decorators/get-mcp-client.decorator';
import { QueryWithSiteIdAndTimeAndPaginationDto } from '../dto/pagination-query.dto';
import { ForbiddenException } from '@nestjs/common';

/**
 * Base controller with common transformation utilities
 * Reduces code duplication in controllers
 */
export abstract class BaseController {
  constructor(protected readonly transformerService: TransformerService) {}

  /**
   * Transform entity to DTO and wrap in response format
   * @param dtoClass DTO class to transform to
   * @param entity Entity to transform
   * @param message Optional success message
   * @returns Formatted response with transformed data
   */
  protected transformResponse<T, V>(
    dtoClass: ClassConstructor<T>,
    entity: V,
    message?: string,
  ): { msg: string; data: T } {
    const dto = this.transformerService.transformToDto(dtoClass, entity);
    return {
      msg: message || 'success',
      data: dto,
    };
  }

  /**
   * Transform pagination result to DTO and wrap in response format
   * @param dtoClass DTO class to transform to
   * @param paginationResult Pagination result with list of entities
   * @param message Optional success message
   * @returns Formatted response with transformed pagination data
   */
  protected transformPaginationResponse<T, V>(
    dtoClass: ClassConstructor<T>,
    paginationResult: {
      list: V[];
      totalCount: number;
      pageSize: number;
      pageNum: number;
    },
    message?: string,
  ): {
    msg: string;
    data: { list: T[]; totalCount: number; pageSize: number; pageNum: number };
  } {
    const transformedResult = this.transformerService.transformPaginationResult(
      dtoClass,
      paginationResult,
    );
    return {
      msg: message || 'success',
      data: transformedResult,
    };
  }

  /**
   * Transform array of entities to DTOs and wrap in response format
   * @param dtoClass DTO class to transform to
   * @param entities Array of entities to transform
   * @param message Optional success message
   * @returns Formatted response with transformed array data
   */
  protected transformArrayResponse<T, V>(
    dtoClass: ClassConstructor<T>,
    entities: V[],
    message?: string,
  ): { msg: string; data: T[] } {
    const dtos = this.transformerService.transformToDtoArray(
      dtoClass,
      entities,
    );
    return {
      msg: message || 'success',
      data: dtos,
    };
  }

  protected checkQuerySitePermissionAndThrowException(
    query: QueryWithSiteIdAndTimeAndPaginationDto,
    mcpClient: McpClient,
  ) {
    if (query.siteId && query.siteId !== mcpClient.siteId) {
      throw new ForbiddenException(
        'You are not authorized to access this siteId',
      );
    }
    if (query.cicSiteId && query.cicSiteId !== mcpClient.cicSiteId) {
      throw new ForbiddenException(
        'You are not authorized to access this cicSiteId',
      );
    }
  }
}
