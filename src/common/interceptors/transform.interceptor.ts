import {
  Injectable,
  NestInterceptor,
  ExecutionContext,
  CallHandler,
  StreamableFile,
} from '@nestjs/common';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import { ResponseCode } from '../constants/response-code.constant';

export interface ApiResponse<T> {
  code: number;
  msg: string;
  data?: T;
}

interface ControllerResponse {
  message?: string;
  msg?: string;
  data?: unknown;
}

@Injectable()
export class TransformInterceptor<T> implements NestInterceptor<
  T,
  ApiResponse<T> | StreamableFile
> {
  intercept(
    context: ExecutionContext,
    next: CallHandler,
  ): Observable<ApiResponse<T> | StreamableFile> {
    return next.handle().pipe(
      map((data: unknown) => {
        // Skip transformation for StreamableFile (binary files)
        if (data instanceof StreamableFile) {
          return data;
        }

        const controllerResponse = data as ControllerResponse | undefined;
        const responseData: ApiResponse<T> = {
          code: ResponseCode.SUCCESS,
          msg:
            controllerResponse?.msg || controllerResponse?.message || 'success',
        };

        // Only include data if it exists
        const dataValue =
          controllerResponse?.data !== undefined
            ? (controllerResponse.data as T)
            : (data as T);

        // Include data field only if it's not undefined/null or if it's an object/array
        if (dataValue !== undefined && dataValue !== null) {
          responseData.data = dataValue;
        }

        return responseData;
      }),
    );
  }
}
