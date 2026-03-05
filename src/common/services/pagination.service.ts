import { Injectable } from '@nestjs/common';
import { Op, FindOptions, WhereOptions, Model } from 'sequelize';
import { QueryWithPaginationDto } from '../dto/pagination-query.dto';

export interface PaginationResult<T> {
  list: T[];
  totalCount: number;
  pageSize: number;
  pageNum: number;
}

export interface PaginationOptions {
  pageNum?: number;
  pageSize?: number;
  startTime?: string;
  endTime?: string;
  additionalWhere?: WhereOptions;
  orderBy?: [string, 'ASC' | 'DESC'];
  timeField?: string; // Field name for time filtering (default: 'created_at')
}

/**
 * Generic pagination service for Sequelize models
 * Can be reused across different modules
 */
@Injectable()
export class PaginationService {
  /**
   * Build where clause with time range filtering
   */
  private buildTimeRangeWhere(
    startTime?: string,
    endTime?: string,
    timeField: string = 'created_at',
  ): WhereOptions | undefined {
    if (!startTime && !endTime) {
      return undefined;
    }

    const timeFilter: Record<string | symbol, unknown> = {};

    if (startTime && endTime) {
      timeFilter[Op.between] = [new Date(startTime), new Date(endTime)];
    } else if (startTime) {
      timeFilter[Op.gte] = new Date(startTime);
    } else if (endTime) {
      timeFilter[Op.lte] = new Date(endTime);
    }

    // Op.between / Op.gte / Op.lte are Symbols; Object.keys() only returns string keys
    if (Reflect.ownKeys(timeFilter).length > 0) {
      return { [timeField]: timeFilter };
    }
    return undefined;
  }

  /**
   * Build complete where clause with time range and additional conditions
   */
  private buildWhereClause(
    options: PaginationOptions,
  ): WhereOptions | undefined {
    const whereClause: WhereOptions = {};

    // Add time range filtering
    const timeRangeWhere = this.buildTimeRangeWhere(
      options.startTime,
      options.endTime,
      options.timeField,
    );
    if (timeRangeWhere) {
      Object.assign(whereClause, timeRangeWhere);
    }

    // Merge with additional where conditions
    if (options.additionalWhere) {
      Object.assign(whereClause, options.additionalWhere);
    }

    return Object.keys(whereClause).length > 0 ? whereClause : undefined;
  }

  /**
   * Convert pagination DTO to PaginationOptions
   * @param dto Pagination DTO (can extend QueryWithPaginationDto or QueryWithTimeAndPaginationDto)
   * @param additionalWhere Additional where conditions
   * @param orderBy Order by clause (default: ['created_at', 'DESC'])
   * @param timeField Field name for time filtering (default: 'created_at')
   * @returns PaginationOptions
   */
  buildPaginationOptions(
    dto: QueryWithPaginationDto & { startTime?: string; endTime?: string },
    additionalWhere?: WhereOptions,
    orderBy: [string, 'ASC' | 'DESC'] = ['created_at', 'DESC'],
    timeField: string = 'updated_at',
  ): PaginationOptions {
    return {
      pageNum: dto.pageNum ?? 1,
      pageSize: dto.pageSize ?? 10,
      startTime: dto.startTime,
      endTime: dto.endTime,
      additionalWhere,
      orderBy,
      timeField,
    };
  }

  /**
   * Paginate any Sequelize model with time range filtering
   * @param repository Sequelize model repository
   * @param options Pagination options
   * @returns Paginated result
   */
  async paginate<T extends Model<T>>(
    repository: {
      findAndCountAll(
        options?: FindOptions,
      ): Promise<{ rows: T[]; count: number }>;
    },
    options: PaginationOptions,
  ): Promise<PaginationResult<T>> {
    const pageNum = options.pageNum ?? 1;
    const pageSize = options.pageSize ?? 10;
    const orderBy = options.orderBy ?? ['created_at', 'DESC'];

    const offset = (pageNum - 1) * pageSize;
    const limit = pageSize;

    const whereClause = this.buildWhereClause(options);

    const { rows: records, count: totalCount } =
      await repository.findAndCountAll({
        where: whereClause,
        limit,
        offset,
        order: [orderBy] as [string, 'ASC' | 'DESC'][],
        raw: false,
      });

    return {
      list: records.map((record) => (record.toJSON ? record.toJSON() : record)),
      totalCount,
      pageSize,
      pageNum,
    };
  }

  /**
   * Paginate using DTO directly (convenience method)
   * @param repository Sequelize model repository
   * @param dto Pagination DTO
   * @param additionalWhere Additional where conditions
   * @param orderBy Order by clause (default: ['created_at', 'DESC'])
   * @param timeField Field name for time filtering (default: 'created_at')
   * @returns Paginated result
   */
  async paginateWithDto<T extends Model<T>>(
    repository: {
      findAndCountAll(
        options?: FindOptions,
      ): Promise<{ rows: T[]; count: number }>;
    },
    dto: QueryWithPaginationDto & { startTime?: string; endTime?: string },
    additionalWhere?: WhereOptions,
    orderBy: [string, 'ASC' | 'DESC'] = ['created_at', 'DESC'],
    timeField: string = 'created_at',
  ): Promise<PaginationResult<T>> {
    const options = this.buildPaginationOptions(
      dto,
      additionalWhere,
      orderBy,
      timeField,
    );
    return this.paginate(repository, options);
  }
}
