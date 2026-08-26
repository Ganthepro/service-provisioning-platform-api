import {
    ExceptionFilter,
    Catch,
    ArgumentsHost,
    HttpException,
} from '@nestjs/common';
import { Request, Response } from 'express';
import { ErrorResponseDto } from '../dtos/error-response.dto';

@Catch(HttpException)
export class HttpExceptionFilter implements ExceptionFilter {
    catch(exception: HttpException, host: ArgumentsHost) {
        const ctx = host.switchToHttp();
        const response = ctx.getResponse<Response<ErrorResponseDto>>();
        const request = ctx.getRequest<Request>();
        const status = exception.getStatus();
        const payload = exception.getResponse();

        response.status(status).json({
            statusCode: status,
            timestamp: new Date().toISOString(),
            message:
                typeof payload === 'string'
                    ? payload
                    : ((payload as { message?: string }).message ??
                      exception.message),
            path: request.url,
        });
    }
}