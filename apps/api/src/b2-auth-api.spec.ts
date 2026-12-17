import { inspect } from 'node:util';
import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Injectable,
  Logger,
  Patch,
  Post,
  Put,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';
import type { CanActivate, INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types';
import { createB2Http } from './http/b2-http';

const trustedOrigin = 'https://app.example.test';
const untrustedOrigin = 'https://other.example.test';
const testResourcePath = '/b2-test-resource';
const privateResourcePath = `${testResourcePath}/private`;
const unexpectedErrorMessage = 'Внутренняя подробность тестовой ошибки';
const registerBody = {
  email: 'user@example.test',
  password: 'Ab1!defg',
  name: 'Иван',
};
const loginBody = { email: registerBody.email, password: 'legacy' };

const invalidRequest = {
  code: 'INVALID_REQUEST',
  message: 'Некорректный запрос',
};
const csrfRejected = {
  code: 'CSRF_REJECTED',
  message: 'Источник запроса недопустим',
};
const routeNotFound = {
  code: 'ROUTE_NOT_FOUND',
  message: 'Маршрут не найден',
};
const methodNotAllowed = {
  code: 'METHOD_NOT_ALLOWED',
  message: 'Метод не поддерживается',
};
const onRegister = jest.fn();
const onLogin = jest.fn();
const onResourceChange = jest.fn();
const checkSession = jest.fn(() => true);

@Injectable()
class TestSessionGuard implements CanActivate {
  canActivate(): boolean {
    if (!checkSession()) {
      throw new UnauthorizedException();
    }
    return true;
  }
}

@Controller()
class AuthTestController {
  @Post('auth/register')
  register(): void {
    onRegister();
  }

  @Post('auth/login')
  @HttpCode(200)
  login(@Body('password') password: string): void {
    onLogin(password);
  }

  @Post('auth/logout')
  @HttpCode(204)
  logout(): void {}

  @Get('users/current')
  @UseGuards(TestSessionGuard)
  current(): void {}

  @Get('b2-test-error')
  fail(): never {
    throw new Error(unexpectedErrorMessage);
  }
}

@Controller(testResourcePath)
class ResourceTestController {
  @Post()
  create(): void {
    onResourceChange();
  }

  @Put()
  replace(): void {
    onResourceChange();
  }

  @Patch()
  update(): void {
    onResourceChange();
  }

  @Delete()
  remove(): void {
    onResourceChange();
  }

  @Post('private')
  @UseGuards(TestSessionGuard)
  changePrivateResource(): void {
    onResourceChange();
  }
}

describe('HTTP-контракт B2 в NestJS', () => {
  let app: INestApplication<App>;

  beforeAll(async () => {
    const testModule = await Test.createTestingModule({
      controllers: [AuthTestController, ResourceTestController],
      providers: [TestSessionGuard],
    }).compile();

    const http = createB2Http();
    app = testModule.createNestApplication(http.adapter, http.options);
    http.configure(app, [trustedOrigin]);
    await app.init();
  });

  beforeEach(() => {
    onRegister.mockClear();
    onLogin.mockClear();
    onResourceChange.mockClear();
    checkSession.mockReset().mockReturnValue(true);
  });

  afterAll(async () => {
    await app?.close();
  });

  function http() {
    return request(app.getHttpServer());
  }

  function postFromWeb(path: string) {
    return http().post(path).set('Origin', trustedOrigin);
  }

  describe('общие ошибки и маршрутизация', () => {
    it('возвращает контрактный 404 для неизвестного маршрута', async () => {
      await http().get('/b2-unknown-route').expect(404).expect(routeNotFound);
    });

    it('определяет неизвестный маршрут раньше источника и разбора тела', async () => {
      await http()
        .post('/b2-unknown-route')
        .set('Origin', untrustedOrigin)
        .type('json')
        .send('{')
        .expect(404)
        .expect(routeNotFound);
    });

    it('возвращает 405 и Allow для известного пути с неподдерживаемым методом', async () => {
      await http()
        .patch('/auth/register')
        .set('Origin', untrustedOrigin)
        .expect(405)
        .expect(methodNotAllowed)
        .expect('Allow', 'POST')
        .expect('Cache-Control', 'no-store');
    });

    it('перечисляет в Allow все методы многометодного маршрута', async () => {
      const response = await http()
        .get(testResourcePath)
        .expect(405)
        .expect(methodNotAllowed);

      const allowedMethods = response
        .get('Allow')
        ?.split(',')
        .map((method) => method.trim())
        .sort();
      expect(allowedMethods).toEqual(['DELETE', 'PATCH', 'POST', 'PUT']);
    });

    it('возвращает контрактный 500 и записывает технические подробности в журнал', async () => {
      const logError = jest
        .spyOn(Logger.prototype, 'error')
        .mockImplementation(() => {});

      try {
        const response = await http().get('/b2-test-error').expect(500);

        expect(inspect(logError.mock.calls)).toContain(unexpectedErrorMessage);
        expect(response.body).toEqual({
          code: 'INTERNAL_ERROR',
          message: 'Внутренняя ошибка сервера',
        });
      } finally {
        logError.mockRestore();
      }
    });
  });

  describe('разбор и валидация тела', () => {
    it.each([
      ['массив вместо объекта', []],
      ['неверный тип поля', { ...registerBody, email: 123 }],
      ['лишнее поле', { ...registerBody, extra: true }],
    ])(
      'возвращает INVALID_REQUEST без fields при неправильной структуре тела (%s)',
      async (_scenario, body) => {
        await postFromWeb('/auth/register')
          .send(body)
          .expect(400)
          .expect(invalidRequest)
          .expect('Cache-Control', 'no-store');
        expect(onRegister).not.toHaveBeenCalled();
      },
    );

    it('возвращает INVALID_REQUEST при синтаксической ошибке в JSON', async () => {
      await postFromWeb('/auth/login')
        .type('json')
        .send('{')
        .expect(400)
        .expect(invalidRequest)
        .expect('Cache-Control', 'no-store');
    });

    it('возвращает INVALID_REQUEST при другом Content-Type', async () => {
      await postFromWeb('/auth/login')
        .type('text')
        .send(JSON.stringify(loginBody))
        .expect(400)
        .expect(invalidRequest)
        .expect('Cache-Control', 'no-store');
    });

    it('возвращает VALIDATION_FAILED и все нарушения полей регистрации по порядку', async () => {
      await postFromWeb('/auth/register')
        .send({ email: 'invalid-email', password: 'abc', name: 'И' })
        .expect(400)
        .expect({
          code: 'VALIDATION_FAILED',
          message: 'Проверьте поля формы',
          fields: {
            email: ['EMAIL_INVALID'],
            password: ['PASSWORD_TOO_SHORT', 'PASSWORD_WEAK'],
            name: ['NAME_TOO_SHORT'],
          },
        })
        .expect('Cache-Control', 'no-store');
      expect(onRegister).not.toHaveBeenCalled();
    });

    it('возвращает REQUIRED за отсутствующий email при входе', async () => {
      await postFromWeb('/auth/login')
        .send({ password: loginBody.password })
        .expect(400)
        .expect({
          code: 'VALIDATION_FAILED',
          message: 'Проверьте поля формы',
          fields: { email: ['REQUIRED'] },
        })
        .expect('Cache-Control', 'no-store');
    });

    it('возвращает REQUIRED за явно пустой пароль при входе', async () => {
      await postFromWeb('/auth/login')
        .send({ ...loginBody, password: '' })
        .expect(400)
        .expect({
          code: 'VALIDATION_FAILED',
          message: 'Проверьте поля формы',
          fields: { password: ['REQUIRED'] },
        })
        .expect('Cache-Control', 'no-store');
      expect(onLogin).not.toHaveBeenCalled();
    });

    it('передаёт допустимый пароль обработчику входа без изменений', async () => {
      const password = '  LeGaCy  ';

      await postFromWeb('/auth/login')
        .send({ ...loginBody, password })
        .expect(200);

      expect(onLogin).toHaveBeenCalledWith(password);
    });

    it('возвращает REQUIRED за все поля при пустом теле', async () => {
      await postFromWeb('/auth/register')
        .expect(400)
        .expect({
          code: 'VALIDATION_FAILED',
          message: 'Проверьте поля формы',
          fields: {
            email: ['REQUIRED'],
            password: ['REQUIRED'],
            name: ['REQUIRED'],
          },
        })
        .expect('Cache-Control', 'no-store');
    });
  });

  describe('проверка источника', () => {
    const trustedSources: [string, Record<string, string>][] = [
      ['доверенный Origin', { Origin: trustedOrigin }],
      ['стандартный порт в Origin', { Origin: `${trustedOrigin}:443` }],
      ['доверенный Referer', { Referer: `${trustedOrigin}/sign-in` }],
    ];
    const rejectedSources: [string, Record<string, string>][] = [
      ['чужой Origin', { Origin: untrustedOrigin }],
      ['чужой Referer', { Referer: `${untrustedOrigin}/sign-in` }],
      ['нестандартный порт', { Origin: `${trustedOrigin}:8443` }],
      ['другая схема', { Origin: 'http://app.example.test' }],
      ['нет обоих заголовков', {}],
      [
        'Origin равен null при доверенном Referer',
        { Origin: 'null', Referer: `${trustedOrigin}/sign-in` },
      ],
      [
        'чужой Origin при доверенном Referer',
        { Origin: untrustedOrigin, Referer: `${trustedOrigin}/sign-in` },
      ],
    ];

    it.each(trustedSources)(
      'пропускает запрос на вход (%s)',
      async (_scenario, headers) => {
        await http()
          .post('/auth/login')
          .set(headers)
          .send(loginBody)
          .expect(200);
      },
    );

    it.each(rejectedSources)(
      'отклоняет запрос на вход (%s)',
      async (_scenario, headers) => {
        await http()
          .post('/auth/login')
          .set(headers)
          .send(loginBody)
          .expect(403)
          .expect(csrfRejected)
          .expect('Cache-Control', 'no-store');
      },
    );

    it('отклоняет источник регистрации до разбора тела и вызова обработчика', async () => {
      await http()
        .post('/auth/register')
        .set('Origin', untrustedOrigin)
        .type('json')
        .send('{')
        .expect(403)
        .expect(csrfRejected)
        .expect('Cache-Control', 'no-store');
      expect(onRegister).not.toHaveBeenCalled();
    });

    it('отклоняет чужой источник при выходе без cookie и тела', async () => {
      await http()
        .post('/auth/logout')
        .set('Origin', untrustedOrigin)
        .expect(403)
        .expect(csrfRejected)
        .expect('Cache-Control', 'no-store');
    });

    it('отклоняет недоверенный запрос к закрытому маршруту до проверки сессии', async () => {
      checkSession.mockReturnValueOnce(false);

      await http()
        .post(privateResourcePath)
        .set('Origin', untrustedOrigin)
        .expect(403)
        .expect(csrfRejected);

      expect(checkSession).not.toHaveBeenCalled();
      expect(onResourceChange).not.toHaveBeenCalled();
    });

    it('проверяет сессию для запроса к закрытому маршруту с доверенного источника', async () => {
      await postFromWeb(privateResourcePath).expect(201);

      expect(checkSession).toHaveBeenCalledTimes(1);
      expect(onResourceChange).toHaveBeenCalledTimes(1);
    });
  });

  describe('CSRF для изменяющих маршрутов вне /auth', () => {
    const methods = [
      ['post', 201],
      ['put', 200],
      ['patch', 200],
      ['delete', 200],
    ] as const;

    it.each(methods)(
      'отклоняет запрос %s с недоверенного источника до вызова обработчика',
      async (method) => {
        await http()
          [method](testResourcePath)
          .set('Origin', untrustedOrigin)
          .expect(403)
          .expect(csrfRejected);
        expect(onResourceChange).not.toHaveBeenCalled();
      },
    );

    it.each(methods)(
      'передаёт запрос %s с доверенного источника обработчику',
      async (method, successStatus) => {
        await http()
          [method](testResourcePath)
          .set('Origin', trustedOrigin)
          .expect(successStatus);
        expect(onResourceChange).toHaveBeenCalledTimes(1);
      },
    );
  });

  describe('запрет кэширования ответов auth', () => {
    it('принимает JSON с charset при регистрации и добавляет no-store', async () => {
      await postFromWeb('/auth/register')
        .set('Content-Type', 'application/json; charset=utf-8')
        .send(registerBody)
        .expect(201)
        .expect('Cache-Control', 'no-store');
      expect(onRegister).toHaveBeenCalledTimes(1);
    });

    it('добавляет no-store при входе с паролем, созданным по прежним правилам', async () => {
      await postFromWeb('/auth/login')
        .send(loginBody)
        .expect(200)
        .expect('Cache-Control', 'no-store');
    });

    it('игнорирует тело при выходе и добавляет no-store', async () => {
      await postFromWeb('/auth/logout')
        .type('json')
        .send('{')
        .expect(204)
        .expect('Cache-Control', 'no-store')
        .expect('');
    });

    it('добавляет no-store при получении текущего пользователя без проверки источника', async () => {
      await http()
        .get('/users/current')
        .set('Origin', untrustedOrigin)
        .expect(200)
        .expect('Cache-Control', 'no-store');
    });

    it('добавляет no-store к отказу при запросе текущего пользователя без сессии', async () => {
      checkSession.mockReturnValueOnce(false);

      await http()
        .get('/users/current')
        .expect(401)
        .expect('Cache-Control', 'no-store');
    });
  });
});
