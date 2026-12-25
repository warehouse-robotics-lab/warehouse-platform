import {
  delay,
  getAvailablePort,
  isPortListening,
  startApiProcess,
  startRedisFixture,
  stopApiProcess,
} from './api-process-helpers';

const trustedOrigins = 'http://localhost:3000';
const deadlineMs = 10_000;
const connectionCloseDeadlineMs = 1_000;

async function expectRedisConnectionsClosed(
  redis: Awaited<ReturnType<typeof startRedisFixture>>,
): Promise<void> {
  const deadline = Date.now() + connectionCloseDeadlineMs;
  while (redis.activeConnections() > 0 && Date.now() < deadline) {
    await delay(10);
  }

  expect(redis.activeConnections()).toBe(0);
}

async function waitForConnectionOrHttpListener(
  redis: Awaited<ReturnType<typeof startRedisFixture>>,
  apiPort: number,
  timeoutMs: number,
): Promise<{ firstConnectionAcceptedAt?: number; listenerOpened: boolean }> {
  const deadline = Date.now() + timeoutMs;
  const connection = redis.firstConnectionAcceptedAt.then(
    (firstConnectionAcceptedAt) => ({ firstConnectionAcceptedAt }),
  );

  while (Date.now() < deadline) {
    if (await isPortListening(apiPort)) {
      return { listenerOpened: true };
    }

    const result = await Promise.race([
      connection,
      delay(50).then(() => undefined),
    ]);
    if (result)
      return {
        firstConnectionAcceptedAt: result.firstConnectionAcceptedAt,
        listenerOpened: false,
      };
  }

  return { listenerOpened: await isPortListening(apiPort) };
}

describe('Redis startup gate (e2e)', () => {
  const databaseUrl = process.env.TEST_DATABASE_URL;

  beforeAll(() => {
    if (!databaseUrl) {
      throw new Error(
        'TEST_DATABASE_URL is required for Redis startup e2e tests.',
      );
    }
  });

  it('does not listen for HTTP until Redis readiness is confirmed', async () => {
    const redis = await startRedisFixture('gated');
    const apiPort = await getAvailablePort();
    const api = startApiProcess({
      port: apiPort,
      redisUrl: redis.url,
      trustedOrigins,
      databaseUrl,
    });

    try {
      const startup = await waitForConnectionOrHttpListener(
        redis,
        apiPort,
        5_000,
      );
      expect(startup.listenerOpened).toBe(false);
      expect(startup.firstConnectionAcceptedAt).toEqual(expect.any(Number));

      const firstCommand = await Promise.race([
        redis.firstCommand,
        delay(2_000).then(() => undefined),
      ]);
      expect(firstCommand).toEqual(expect.any(Array));
      expect(await isPortListening(apiPort)).toBe(false);

      redis.release();

      const readyDeadline = Date.now() + 10_000;
      let healthStatus: number | undefined;
      while (Date.now() < readyDeadline && api.child.exitCode === null) {
        try {
          const response = await fetch(`http://127.0.0.1:${apiPort}/health`, {
            signal: AbortSignal.timeout(250),
          });
          healthStatus = response.status;
          if (healthStatus === 200) break;
        } catch {
          await delay(50);
        }
      }

      expect(healthStatus).toBe(200);
    } finally {
      await stopApiProcess(api);
      await expectRedisConnectionsClosed(redis);
      await redis.close();
    }
  }, 20_000);

  it('exits within the Redis deadline without listening or logging credentials when Redis accepts but never responds', async () => {
    const redis = await startRedisFixture('unresponsive');
    const apiPort = await getAvailablePort();
    const password = 'test-redis-secret';
    const redisUrl = redis.url.replace(
      'redis://',
      `redis://warehouse:${password}@`,
    );
    const api = startApiProcess({
      port: apiPort,
      redisUrl,
      trustedOrigins,
      databaseUrl,
    });

    try {
      const startup = await waitForConnectionOrHttpListener(
        redis,
        apiPort,
        5_000,
      );
      expect(startup.listenerOpened).toBe(false);
      expect(startup.firstConnectionAcceptedAt).toEqual(expect.any(Number));

      const deadline = startup.firstConnectionAcceptedAt! + deadlineMs;
      let listenerOpened = false;
      while (Date.now() < deadline && api.child.exitCode === null) {
        if (await isPortListening(apiPort)) {
          listenerOpened = true;
          break;
        }
        await delay(40);
      }

      const exitCode = api.child.exitCode;
      const processExitAt = api.exitedAt();
      const elapsedMs =
        processExitAt === undefined
          ? Number.POSITIVE_INFINITY
          : processExitAt - startup.firstConnectionAcceptedAt!;

      expect(listenerOpened).toBe(false);
      expect(await isPortListening(apiPort)).toBe(false);
      expect(exitCode).not.toBeNull();
      expect(exitCode).not.toBe(0);
      expect(elapsedMs).toBeLessThanOrEqual(deadlineMs);
      await expectRedisConnectionsClosed(redis);
      expect(api.output()).toMatch(/redis/i);
      expect(api.output()).not.toContain(password);
      expect(api.output()).not.toContain(redisUrl);
    } finally {
      await stopApiProcess(api);
      await redis.close();
    }
  }, 20_000);

  it('exits within the readiness deadline when Redis refuses connections', async () => {
    const redis = await startRedisFixture('refusing');
    const apiPort = await getAvailablePort();
    const api = startApiProcess({
      port: apiPort,
      redisUrl: redis.url,
      trustedOrigins,
      databaseUrl,
    });

    try {
      const startup = await waitForConnectionOrHttpListener(
        redis,
        apiPort,
        5_000,
      );
      expect(startup.listenerOpened).toBe(false);
      expect(startup.firstConnectionAcceptedAt).toEqual(expect.any(Number));

      const deadline = startup.firstConnectionAcceptedAt! + deadlineMs;
      let listenerOpened = false;
      while (Date.now() < deadline && api.child.exitCode === null) {
        if (await isPortListening(apiPort)) {
          listenerOpened = true;
          break;
        }
        await delay(40);
      }

      expect(listenerOpened).toBe(false);
      expect(await isPortListening(apiPort)).toBe(false);
      expect(api.child.exitCode).not.toBeNull();
      expect(api.child.exitCode).not.toBe(0);
      expect(api.output()).toMatch(/redis/i);
      const processExitAt = api.exitedAt();
      expect(processExitAt).toEqual(expect.any(Number));
      expect(
        processExitAt! - startup.firstConnectionAcceptedAt!,
      ).toBeLessThanOrEqual(deadlineMs);
      await expectRedisConnectionsClosed(redis);
    } finally {
      await stopApiProcess(api);
      await redis.close();
    }
  }, 20_000);

  it('rejects an invalid Redis URL before connecting or opening the HTTP port', async () => {
    const redis = await startRedisFixture('ready');
    const apiPort = await getAvailablePort();
    const invalidRedisUrl =
      'http://warehouse:test-invalid-url-secret@127.0.0.1:6379';
    const api = startApiProcess({
      port: apiPort,
      redisUrl: invalidRedisUrl,
      trustedOrigins,
      databaseUrl,
    });

    try {
      const deadline = Date.now() + 5_000;
      while (Date.now() < deadline && api.child.exitCode === null) {
        await delay(25);
      }

      expect(api.child.exitCode).not.toBeNull();
      expect(api.child.exitCode).not.toBe(0);
      expect(redis.activeConnections()).toBe(0);
      expect(await isPortListening(apiPort)).toBe(false);
      expect(api.output()).not.toContain('test-invalid-url-secret');
      expect(api.output()).not.toContain(invalidRedisUrl);
    } finally {
      await stopApiProcess(api);
      await redis.close();
    }
  }, 10_000);
});
