import { Catch, HttpException, HttpStatus, Logger } from '@nestjs/common';
import type { ArgumentsHost, ExceptionFilter } from '@nestjs/common';
import { createErrorResponse } from '@warehouse/contracts';
import type { ErrorCode, ErrorResponse } from '@warehouse/contracts';
import type { Response } from 'express';

const statusByCode = {
  INVALID_REQUEST: HttpStatus.BAD_REQUEST,
  VALIDATION_FAILED: HttpStatus.BAD_REQUEST,
  EMAIL_ALREADY_TAKEN: HttpStatus.CONFLICT,
  INVALID_CREDENTIALS: HttpStatus.UNAUTHORIZED,
  UNAUTHENTICATED: HttpStatus.UNAUTHORIZED,
  CSRF_REJECTED: HttpStatus.FORBIDDEN,
  TOO_MANY_ATTEMPTS: HttpStatus.TOO_MANY_REQUESTS,
  EMAIL_RATE_LIMITED: HttpStatus.TOO_MANY_REQUESTS,
  REGISTRATION_RATE_LIMITED: HttpStatus.TOO_MANY_REQUESTS,
  ROUTE_NOT_FOUND: HttpStatus.NOT_FOUND,
  METHOD_NOT_ALLOWED: HttpStatus.METHOD_NOT_ALLOWED,
  SERVICE_UNAVAILABLE: HttpStatus.SERVICE_UNAVAILABLE,
  INTERNAL_ERROR: HttpStatus.INTERNAL_SERVER_ERROR,
} satisfies Record<ErrorCode, HttpStatus>;

const codeByNestStatus = new Map<number, ErrorCode>([
  [HttpStatus.BAD_REQUEST, 'INVALID_REQUEST'],
  [HttpStatus.UNAUTHORIZED, 'UNAUTHENTICATED'],
  [HttpStatus.NOT_FOUND, 'ROUTE_NOT_FOUND'],
  [HttpStatus.METHOD_NOT_ALLOWED, 'METHOD_NOT_ALLOWED'],
  [HttpStatus.SERVICE_UNAVAILABLE, 'SERVICE_UNAVAILABLE'],
]);

export class ApiHttpException extends HttpException {
  constructor(readonly body: ErrorResponse) {
    super(body, statusByCode[body.code]);
  }
}

@Catch()
export class ApiExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(ApiExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const response = host.switchToHttp().getResponse<Response>();
    const body = this.getBody(exception);

    if (body.code === 'INTERNAL_ERROR') {
      this.logger.error('Непредвиденная ошибка HTTP-запроса', exception);
    }

    if (response.headersSent) {
      response.end();
      return;
    }

    response.status(statusByCode[body.code]).json(body);
  }

  private getBody(exception: unknown): ErrorResponse {
    if (exception instanceof ApiHttpException) {
      return exception.body;
    }

    const code =
      exception instanceof HttpException
        ? codeByNestStatus.get(exception.getStatus())
        : undefined;

    return createErrorResponse(code ?? 'INTERNAL_ERROR');
  }
}
