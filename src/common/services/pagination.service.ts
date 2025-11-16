import { Injectable, Logger } from '@nestjs/common';
import { Op, FindOptions, WhereOptions, Model } from 'sequelize';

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
  timeField?: string; // Field name for time filtering (default: 'createdAt')
}

/**
 * Generic pagination service for Sequelize models
 * Can be reused across different modules
 */
@Injectable()
export class PaginationService {
  private readonly logger = new Logger(PaginationService.name);

  /**
   * Build where clause with time range filtering
   */
  private buildTimeRangeWhere(
    startTime?: string,
    endTime?: string,
    timeField: string = 'createdAt',
  ): WhereOptions | undefined {
    if (!startTime && !endTime) {
      return undefined;
    }

    const timeFilter: WhereOptions = {};

    if (startTime && endTime) {
      timeFilter[Op.between as unknown as string] = [
        new Date(startTime),
        new Date(endTime),
      ];
    } else if (startTime) {
      timeFilter[Op.gte as unknown as string] = new Date(startTime);
    } else if (endTime) {
      timeFilter[Op.lte as unknown as string] = new Date(endTime);
    }

    if (Object.keys(timeFilter).length > 0) {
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
   * Paginate any Sequelize model with time range filtering
   * @param repository Sequelize model repository
   * @param options Pagination options
   * @param entityName Entity name for logging (optional)
   * @returns Paginated result
   */
  async paginate<T extends Model<T>>(
    repository: {
      findAndCountAll(
        options?: FindOptions,
      ): Promise<{ rows: T[]; count: number }>;
    },
    options: PaginationOptions,
    entityName: string = 'entity',
  ): Promise<PaginationResult<T>> {
    const pageNum = options.pageNum ?? 1;
    const pageSize = options.pageSize ?? 10;
    const orderBy = options.orderBy ?? ['createdAt', 'DESC'];

    this.logger.log(
      `Fetching ${entityName}s with pagination - pageNum: ${pageNum}, pageSize: ${pageSize}, startTime: ${options.startTime}, endTime: ${options.endTime}`,
    );

    const offset = (pageNum - 1) * pageSize;
    const limit = pageSize;

    const whereClause = this.buildWhereClause(options);

    const { rows: records, count: totalCount } =
      await repository.findAndCountAll({
        where: whereClause,
        limit,
        offset,
        order: [orderBy],
      });

    this.logger.log(
      `Found ${records.length} ${entityName}s (page ${pageNum} of ${Math.ceil(totalCount / pageSize)})`,
    );

    return {
      list: records,
      totalCount,
      pageSize,
      pageNum,
    };
  }
}
