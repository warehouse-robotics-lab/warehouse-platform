import request from 'supertest';
import {
  delay,
  getAvailablePort,
  startApiProcess,
  startRedisFixture,
  stopApiProcess,
} from './api-process-helpers';

const trustedOrigin = 'https://app.example.com';
const untrustedOrigin = 'https://untrusted.example.net';
const trustedOrigins = `${trustedOrigin},http://localhost:3000`;

const documentedPaths = [
  { path: '/auth/register', method: 'POST' },
  { path: '/auth/login', method: 'POST' },
  { path: '/auth/logout', method: 'POST' },
  { path: '/users/current', method: 'GET' },
];

async function waitForHealth(
  apiUrl: string,
  child: ReturnType<typeof startApiProcess>['child'],
): Promise<void> {
  const deadline = Date.now() + 15_000;

  while (Date.now() < deadline && child.exitCode === null) {
    try {
      const response = await request(apiUrl).get('/health').timeout({
        response: 500,
        deadline: 750,
      });
      if (response.status === 200) return;
    } catch {
      await delay(50);
    }
  }

  throw new Error('API did not become healthy before the e2e test deadline.');
}

function normalizedHeaderValues(value: string | undefined): string[] {
  return (value ?? '')
    .split(',')
    .map((item) => item.trim().toLowerCase())
    .filter(Boolean);
}

function expectVaryOrigin(value: string | undefined) {
  expect(normalizedHeaderValues(value)).toContain('origin');
}

describe('CORS and preflight (e2e)', () => {
  const databaseUrl = process.env.TEST_DATABASE_URL;
  let apiUrl: string;
  let api: ReturnType<typeof startApiProcess> | undefined;
  let redis: Awaited<ReturnType<typeof startRedisFixture>> | undefined;

  beforeAll(async () => {
    if (!databaseUrl) {
      throw new Error('TEST_DATABASE_URL is required for CORS e2e tests.');
    }

    const port = await getAvailablePort();
    redis = await startRedisFixture('ready');
    api = startApiProcess({
      port,
      redisUrl: redis.url,
      trustedOrigins,
      databaseUrl,
    });
    apiUrl = `http://127.0.0.1:${port}`;
    await waitForHealth(apiUrl, api.child);
  }, 25_000);

  afterAll(async () => {
    await stopApiProcess(api);
    await redis?.close();
  });

  it.each(documentedPaths)(
    'answers OPTIONS $path with 204 and its documented $method without cookie',
    async ({ path, method }) => {
      const response = await request(apiUrl)
        .options(path)
        .set('Origin', trustedOrigin)
        .set('Access-Control-Request-Method', method)
        .set('Access-Control-Request-Headers', 'content-type')
        .expect(204);

      expect(response.text ?? '').toBe('');
      expect(response.headers['access-control-allow-origin']).toBe(
        trustedOrigin,
      );
      expect(response.headers['access-control-allow-credentials']).toBe('true');
      expectVaryOrigin(response.headers.vary);
      expect(
        normalizedHeaderValues(
          response.headers['access-control-allow-methods'],
        ),
      ).toContain(method.toLowerCase());
      expect(
        normalizedHeaderValues(
          response.headers['access-control-allow-headers'],
        ),
      ).toContain('content-type');
      expect(response.headers['set-cookie']).toBeUndefined();
    },
  );

  it('derives GET for the registered /health route outside auth OpenAPI', async () => {
    const response = await request(apiUrl)
      .options('/health')
      .set('Origin', trustedOrigin)
      .set('Access-Control-Request-Method', 'GET')
      .expect(204);

    expect(
      normalizedHeaderValues(response.headers['access-control-allow-methods']),
    ).toContain('get');
    expectVaryOrigin(response.headers.vary);
  });

  it('adds credentialed CORS headers to a successful response from a trusted Origin', async () => {
    const response = await request(apiUrl)
      .get('/health')
      .set('Origin', trustedOrigin)
      .expect(200);

    expect(response.headers['access-control-allow-origin']).toBe(trustedOrigin);
    expect(response.headers['access-control-allow-credentials']).toBe('true');
    expect(response.headers['access-control-expose-headers']).toBe(
      'Retry-After',
    );
    expectVaryOrigin(response.headers.vary);
  });

  it.each([
    ['https://APP.example.com:443', '/auth/login', 'POST'],
    ['http://LOCALHOST:3000', '/health', 'GET'],
  ])(
    'matches Origin case and default-port normalization for %s',
    async (origin, path, method) => {
      const response = await request(apiUrl)
        .options(path)
        .set('Origin', origin)
        .set('Access-Control-Request-Method', method)
        .expect(204);

      expect(response.headers['access-control-allow-origin']).toBe(origin);
      expectVaryOrigin(response.headers.vary);
    },
  );

  it('rejects an otherwise trusted host on a different port', async () => {
    const response = await request(apiUrl)
      .options('/health')
      .set('Origin', 'http://LOCALHOST:80')
      .set('Access-Control-Request-Method', 'GET')
      .expect(403);

    expect(response.body).toEqual({
      code: 'CSRF_REJECTED',
      message: 'Источник запроса недопустим',
    });
    expectVaryOrigin(response.headers.vary);
  });

  it.each([
    ['untrusted Origin', { Origin: untrustedOrigin }],
    ['null Origin', { Origin: 'null' }],
    ['missing Origin', {}],
    [
      'missing Origin with a trusted Referer',
      { Referer: `${trustedOrigin}/account/profile` },
    ],
  ])(
    'rejects a known-path preflight with %s using the CSRF contract',
    async (_description, sourceHeaders) => {
      const response = await request(apiUrl)
        .options('/auth/login')
        .set('Access-Control-Request-Method', 'POST')
        .set(sourceHeaders)
        .expect(403);

      expect(response.body).toEqual({
        code: 'CSRF_REJECTED',
        message: 'Источник запроса недопустим',
      });
      expectVaryOrigin(response.headers.vary);
    },
  );

  it.each([
    ['trusted Origin', trustedOrigin],
    ['untrusted Origin', untrustedOrigin],
  ])(
    'returns the ROUTE_NOT_FOUND contract for unknown preflight with %s',
    async (_description, origin) => {
      const response = await request(apiUrl)
        .options('/not-a-documented-route')
        .set('Origin', origin)
        .set('Access-Control-Request-Method', 'POST')
        .expect(404);

      expect(response.body).toEqual({
        code: 'ROUTE_NOT_FOUND',
        message: 'Маршрут не найден',
      });
      expectVaryOrigin(response.headers.vary);
      if (origin === trustedOrigin) {
        expect(response.headers['access-control-allow-origin']).toBe(
          trustedOrigin,
        );
        expect(response.headers['access-control-allow-credentials']).toBe(
          'true',
        );
        expect(response.headers['access-control-expose-headers']).toBe(
          'Retry-After',
        );
        expectVaryOrigin(response.headers.vary);
      }
    },
  );

  it('returns ROUTE_NOT_FOUND for an unknown preflight without Origin', async () => {
    const response = await request(apiUrl)
      .options('/not-a-documented-route')
      .set('Access-Control-Request-Method', 'POST')
      .expect(404);

    expect(response.body).toEqual({
      code: 'ROUTE_NOT_FOUND',
      message: 'Маршрут не найден',
    });
    expectVaryOrigin(response.headers.vary);
  });

  it('adds credentialed CORS headers to an error response from a trusted Origin', async () => {
    const response = await request(apiUrl)
      .get('/not-a-documented-route')
      .set('Origin', trustedOrigin)
      .expect(404);

    expect(response.headers['access-control-allow-origin']).toBe(trustedOrigin);
    expect(response.headers['access-control-allow-credentials']).toBe('true');
    expect(response.headers['access-control-expose-headers']).toBe(
      'Retry-After',
    );
    expectVaryOrigin(response.headers.vary);
  });
});
