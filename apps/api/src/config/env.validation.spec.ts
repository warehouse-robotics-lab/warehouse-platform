import { validateEnvironment } from './env.validation';

const databaseUrl = 'postgresql://warehouse:warehouse@localhost:5432/warehouse';
const trustedOrigins = 'http://localhost:3000';

describe('validateEnvironment', () => {
  it('uses port 3001 when PORT is not specified', () => {
    expect(
      validateEnvironment({
        DATABASE_URL: databaseUrl,
        TRUSTED_ORIGINS: trustedOrigins,
      }),
    ).toMatchObject({ PORT: 3001, DATABASE_URL: databaseUrl });
  });

  it('uses the default Redis URL when REDIS_URL is not specified', () => {
    expect(
      validateEnvironment({
        DATABASE_URL: databaseUrl,
        TRUSTED_ORIGINS: trustedOrigins,
      }),
    ).toMatchObject({ REDIS_URL: 'redis://localhost:6379' });
  });

  it.each([
    'redis://localhost:6379',
    'redis://localhost:65535',
    'rediss://warehouse:secret@redis.example.com:6380/2',
  ])('accepts supported Redis URL %s', (REDIS_URL) => {
    expect(
      validateEnvironment({
        DATABASE_URL: databaseUrl,
        REDIS_URL,
        TRUSTED_ORIGINS: trustedOrigins,
      }),
    ).toMatchObject({ REDIS_URL });
  });

  it.each([
    'http://localhost:6379',
    'redis://',
    'redis://:6379',
    'redis://localhost:0',
    'redis://localhost:70000',
    'redis://localhost:/',
    'redis://localhost:6379/not-a-number',
    'redis://localhost:6379/',
    'redis://localhost:6379/0/1',
    'redis://localhost:6379?name=api',
    'redis://localhost:6379#fragment',
  ])('rejects invalid REDIS_URL %s without echoing it', (REDIS_URL) => {
    let error: unknown;

    try {
      validateEnvironment({
        DATABASE_URL: databaseUrl,
        REDIS_URL,
        TRUSTED_ORIGINS: trustedOrigins,
      });
    } catch (caught) {
      error = caught;
    }

    expect(error).toBeInstanceOf(Error);
    expect(String(error)).not.toContain(REDIS_URL);
    expect(String(error)).not.toContain('secret');
  });

  it('does not expose credentials in a malformed REDIS_URL error', () => {
    const redisUrl = 'redis://warehouse:test-url-secret@localhost:70000/2';
    let error: unknown;

    try {
      validateEnvironment({
        DATABASE_URL: databaseUrl,
        REDIS_URL: redisUrl,
        TRUSTED_ORIGINS: trustedOrigins,
      });
    } catch (caught) {
      error = caught;
    }

    expect(error).toBeInstanceOf(Error);
    expect(String(error)).not.toContain('test-url-secret');
    expect(String(error)).not.toContain(redisUrl);
  });

  it('accepts and trims comma-separated origins while ignoring empty items', () => {
    expect(
      validateEnvironment({
        DATABASE_URL: databaseUrl,
        TRUSTED_ORIGINS: ' https://app.example.com, , http://localhost:3000, ',
      }).TRUSTED_ORIGINS,
    ).toEqual(['https://app.example.com', 'http://localhost:3000']);
  });

  it('accepts case differences and an explicit default port in config', () => {
    expect(() =>
      validateEnvironment({
        DATABASE_URL: databaseUrl,
        TRUSTED_ORIGINS: 'https://APP.example.com:443',
      }),
    ).not.toThrow();
  });

  it.each([
    'https://app.example.com/',
    'https://app.example.com/path',
    'https://app.example.com?query=1',
    'https://app.example.com#fragment',
    'https://user@app.example.com',
    'https://app.example.com:',
    'ftp://app.example.com',
    '*',
  ])('rejects non-origin TRUSTED_ORIGINS value %s', (TRUSTED_ORIGINS) => {
    expect(() =>
      validateEnvironment({ DATABASE_URL: databaseUrl, TRUSTED_ORIGINS }),
    ).toThrow();
  });

  it('rejects a mixed list instead of using its valid subset', () => {
    expect(() =>
      validateEnvironment({
        DATABASE_URL: databaseUrl,
        TRUSTED_ORIGINS: 'https://app.example.com,not-an-origin',
      }),
    ).toThrow();
  });

  it('does not expose Redis credentials in a configuration error', () => {
    const redisUrl = 'redis://warehouse:test-config-secret@localhost:6379';
    let error: unknown;

    try {
      validateEnvironment({
        DATABASE_URL: databaseUrl,
        REDIS_URL: redisUrl,
        TRUSTED_ORIGINS: 'not-an-origin',
      });
    } catch (caught) {
      error = caught;
    }

    expect(error).toBeInstanceOf(Error);
    expect(String(error)).not.toContain('test-config-secret');
    expect(String(error)).not.toContain(redisUrl);
  });

  it.each([undefined, '', '   ', ', ,'])(
    'rejects TRUSTED_ORIGINS with no non-empty origins',
    (TRUSTED_ORIGINS) => {
      expect(() =>
        validateEnvironment({ DATABASE_URL: databaseUrl, TRUSTED_ORIGINS }),
      ).toThrow();
    },
  );

  it('coerces a valid PORT value to a number', () => {
    expect(
      validateEnvironment({
        PORT: '4000',
        DATABASE_URL: databaseUrl,
        TRUSTED_ORIGINS: trustedOrigins,
      }),
    ).toMatchObject({ PORT: 4000, DATABASE_URL: databaseUrl });
  });

  it.each(['0', '65536', 'not-a-number'])(
    'rejects invalid PORT value %s',
    (PORT) => {
      expect(() =>
        validateEnvironment({
          PORT,
          DATABASE_URL: databaseUrl,
          TRUSTED_ORIGINS: trustedOrigins,
        }),
      ).toThrow();
    },
  );

  it('requires DATABASE_URL', () => {
    expect(() => validateEnvironment({})).toThrow();
  });

  it.each([
    'not-a-url',
    'mysql://warehouse:warehouse@localhost:5432/warehouse',
    'postgres://',
  ])('rejects invalid DATABASE_URL value %s', (DATABASE_URL) => {
    expect(() =>
      validateEnvironment({ DATABASE_URL, TRUSTED_ORIGINS: trustedOrigins }),
    ).toThrow();
  });
});
