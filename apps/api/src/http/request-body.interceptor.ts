import type {
  CallHandler,
  ExecutionContext,
  NestInterceptor,
} from '@nestjs/common';
import {
  createErrorResponse,
  validateLoginRequest,
  validateRegisterRequest,
} from '@warehouse/contracts';
import type {
  LoginRequest,
  RegisterRequest,
  ValidationResult,
} from '@warehouse/contracts';
import { json, urlencoded } from 'express';
import type { Request, RequestHandler, Response } from 'express';
import type { Observable } from 'rxjs';
import { ApiHttpException } from './api-http-exception';

const authValidators = new Map<
  string,
  (payload: unknown) => ValidationResult<LoginRequest | RegisterRequest>
>([
  ['/auth/register', validateRegisterRequest],
  ['/auth/login', validateLoginRequest],
]);

export const authPaths = new Set<string>([
  ...authValidators.keys(),
  '/auth/logout',
  '/users/current',
]);

function parseBody(
  parser: RequestHandler,
  request: Request,
  response: Response,
): Promise<void> {
  return new Promise((resolve, reject) => {
    parser(request, response, (error?: unknown) => {
      if (error) {
        reject(new ApiHttpException(createErrorResponse('INVALID_REQUEST')));
        return;
      }
      resolve();
    });
  });
}

export class RequestBodyInterceptor implements NestInterceptor {
  private readonly authJsonParser = json({
    type: () => true,
    verify: (request, _response, buffer) => {
      // Пустое тело означает отсутствие полей при любом Content-Type.
      if (buffer.length > 0 && !(request as Request).is('application/json')) {
        throw new Error('Ожидался тип содержимого application/json');
      }
    },
  });
  private readonly jsonParser = json();
  private readonly formParser = urlencoded({ extended: true });

  async intercept(
    context: ExecutionContext,
    next: CallHandler,
  ): Promise<Observable<unknown>> {
    const http = context.switchToHttp();
    const request =
      http.getRequest<Request<Record<string, string>, unknown, unknown>>();
    const response = http.getResponse<Response>();
    const route = request.route as { path: unknown } | undefined;
    const path = route?.path;

    if (typeof path === 'string' && authPaths.has(path)) {
      const validate =
        request.method === 'POST' ? authValidators.get(path) : undefined;

      if (validate) {
        await parseBody(this.authJsonParser, request, response);
        const payload = validate(request.body);
        if ('code' in payload) {
          throw new ApiHttpException(payload);
        }
        request.body = payload;
      }
    } else {
      await parseBody(this.jsonParser, request, response);
      await parseBody(this.formParser, request, response);
    }

    return next.handle();
  }
}
