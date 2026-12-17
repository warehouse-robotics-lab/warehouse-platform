import type { INestApplication, NestApplicationOptions } from '@nestjs/common';
import { ExpressAdapter } from '@nestjs/platform-express';
import { createErrorResponse } from '@warehouse/contracts';
import { Router } from 'express';
import type { Request, RequestHandler, Response } from 'express';
import { ApiExceptionFilter, ApiHttpException } from './api-http-exception';
import { authPaths, RequestBodyInterceptor } from './request-body.interceptor';
import { createOriginCheck } from './request-origin';

const routeMethods = [
  'get',
  'post',
  'head',
  'delete',
  'put',
  'patch',
  'propfind',
  'proppatch',
  'mkcol',
  'copy',
  'move',
  'lock',
  'unlock',
  'all',
  'search',
  'query',
  'options',
] as const;

class B2ExpressAdapter extends ExpressAdapter {
  private readonly methodsByPath = new Map<string, Set<string>>();
  private checkOrigin?: (request: Request) => boolean;

  constructor() {
    super();

    // Express уже выбрал маршрут и метод, а guards и перехватчики Nest ещё не запущены.
    for (const method of routeMethods) {
      const register = this[method].bind(this) as (
        path: unknown,
        handler?: RequestHandler,
      ) => unknown;

      this[method] = (path: unknown, handler?: RequestHandler) => {
        if (!handler) {
          return register(path);
        }
        if (typeof path !== 'string') {
          return register(path, handler);
        }

        this.recordMethod(path, method.toUpperCase());

        return register(path, (request, response, next) => {
          this.setCacheControl(path, response);
          if (!this.checkOrigin?.(request)) {
            next(new ApiHttpException(createErrorResponse('CSRF_REJECTED')));
            return;
          }

          return handler(request, response, next);
        });
      };
    }
  }

  configureOrigins(trustedOrigins: readonly string[]): void {
    this.checkOrigin = createOriginCheck(trustedOrigins);
  }

  override setNotFoundHandler(handler: RequestHandler, prefix?: string): void {
    if (!this.checkOrigin) {
      throw new Error(
        'Настройте доверенные источники перед запуском HTTP-слоя B2',
      );
    }

    const { caseSensitive, ignoreTrailingSlash } =
      this.getRouteMatchingOptions();
    const matcher = Router({ caseSensitive, strict: !ignoreTrailingSlash });
    const matchedMethods = new WeakMap<Request, Set<string>>();

    // Express сопоставляет те же параметры и шаблоны пути для ответа 405.
    for (const [path, methods] of this.methodsByPath) {
      matcher.all(path, (request, response, next) => {
        const allowed = matchedMethods.get(request);
        methods.forEach((method) => allowed?.add(method));
        this.setCacheControl(path, response);
        next();
      });
    }

    const rejectUnsupportedMethod: RequestHandler = (
      request,
      response,
      next,
    ) => {
      if (request.method === 'OPTIONS') {
        next();
        return;
      }

      const allowed = new Set<string>();
      matchedMethods.set(request, allowed);
      matcher(request, response, (error?: unknown) => {
        matchedMethods.delete(request);
        if (
          error ||
          allowed.size === 0 ||
          allowed.has(request.method) ||
          allowed.has('ALL')
        ) {
          next(error);
          return;
        }

        response.setHeader('Allow', [...allowed].sort().join(', '));
        next(new ApiHttpException(createErrorResponse('METHOD_NOT_ALLOWED')));
      });
    };

    this.use(rejectUnsupportedMethod);
    super.setNotFoundHandler(handler, prefix);
  }

  private recordMethod(path: string, method: string): void {
    const allowed = this.methodsByPath.get(path) ?? new Set<string>();
    allowed.add(method);
    if (method === 'GET') {
      allowed.add('HEAD');
    }
    this.methodsByPath.set(path, allowed);
  }

  private setCacheControl(path: string, response: Response): void {
    if (authPaths.has(path)) {
      response.setHeader('Cache-Control', 'no-store');
    }
  }
}

export function createB2Http() {
  const adapter = new B2ExpressAdapter();
  // Тело разбирается после выбора маршрута, проверки CSRF и лимита регистрации.
  const options = { bodyParser: false } satisfies NestApplicationOptions;

  return {
    adapter,
    options,
    configure(app: INestApplication, trustedOrigins: readonly string[]): void {
      adapter.configureOrigins(trustedOrigins);
      app.useGlobalFilters(new ApiExceptionFilter());
      app.useGlobalInterceptors(new RequestBodyInterceptor());
    },
  };
}
