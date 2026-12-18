interface RedisReadinessClient {
  ping(): Promise<string>;
  close(): Promise<void>;
}

interface RedisReadinessService {
  waitForReady(
    client: RedisReadinessClient,
    options?: { timeoutMs?: number },
  ): Promise<void>;
}

async function createReadinessService(): Promise<RedisReadinessService> {
  // @ts-expect-error Реализация readiness gate добавляется после ревью тестов.
  const module = (await import('./redis-readiness')) as unknown as {
    RedisReadiness: new () => RedisReadinessService;
  };

  return new module.RedisReadiness();
}

describe('RedisReadiness', () => {
  afterEach(() => {
    jest.useRealTimers();
  });

  it('confirms readiness with PING and leaves the client open on success', async () => {
    const client: jest.Mocked<RedisReadinessClient> = {
      ping: jest.fn().mockResolvedValue('PONG'),
      close: jest.fn().mockResolvedValue(undefined),
    };

    const readiness = await createReadinessService();
    await readiness.waitForReady(client);

    expect(client.ping.mock.calls.length).toBeGreaterThan(0);
    expect(client.close.mock.calls).toHaveLength(0);
  });

  it('retries a transient PING error and keeps the client when Redis becomes ready', async () => {
    jest.useFakeTimers();
    const client: jest.Mocked<RedisReadinessClient> = {
      ping: jest
        .fn()
        .mockRejectedValueOnce(new Error('Redis is loading'))
        .mockResolvedValue('PONG'),
      close: jest.fn().mockResolvedValue(undefined),
    };

    const readiness = await createReadinessService();
    const result = readiness.waitForReady(client);
    await jest.advanceTimersByTimeAsync(10_000);
    await result;

    expect(client.ping.mock.calls).toHaveLength(2);
    expect(client.close.mock.calls).toHaveLength(0);
  });

  it('closes the client when PING does not resolve within the readiness budget', async () => {
    jest.useFakeTimers();
    const client: jest.Mocked<RedisReadinessClient> = {
      ping: jest.fn().mockImplementation(() => new Promise(() => {})),
      close: jest.fn().mockResolvedValue(undefined),
    };
    const readinessService = await createReadinessService();
    const result = expect(
      readinessService.waitForReady(client, { timeoutMs: 100 }),
    ).rejects.toThrow(/redis/i);

    await jest.advanceTimersByTimeAsync(100);
    await result;

    expect(client.ping.mock.calls).toHaveLength(1);
    expect(client.close.mock.calls).toHaveLength(1);
  });
});
