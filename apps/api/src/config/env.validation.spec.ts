import { validateEnvironment } from './env.validation';

const databaseUrl = 'postgresql://warehouse:warehouse@localhost:5432/warehouse';

describe('validateEnvironment', () => {
  it('uses port 3001 when PORT is not specified', () => {
    expect(validateEnvironment({ DATABASE_URL: databaseUrl })).toEqual({
      PORT: 3001,
      DATABASE_URL: databaseUrl,
      PASSWORD_ARGON2_MEMORY_KIB: 19456,
      PASSWORD_ARGON2_TIME_COST: 2,
      PASSWORD_ARGON2_PARALLELISM: 1,
    });
  });

  it('uses the default Argon2id parameters when they are not specified', () => {
    expect(validateEnvironment({ DATABASE_URL: databaseUrl })).toEqual(
      expect.objectContaining({
        PASSWORD_ARGON2_MEMORY_KIB: 19456,
        PASSWORD_ARGON2_TIME_COST: 2,
        PASSWORD_ARGON2_PARALLELISM: 1,
      }),
    );
  });

  it('coerces positive integer Argon2id parameters to numbers', () => {
    expect(
      validateEnvironment({
        DATABASE_URL: databaseUrl,
        PASSWORD_ARGON2_MEMORY_KIB: '32768',
        PASSWORD_ARGON2_TIME_COST: '3',
        PASSWORD_ARGON2_PARALLELISM: '2',
      }),
    ).toEqual(
      expect.objectContaining({
        PASSWORD_ARGON2_MEMORY_KIB: 32768,
        PASSWORD_ARGON2_TIME_COST: 3,
        PASSWORD_ARGON2_PARALLELISM: 2,
      }),
    );
  });

  it.each([
    'PASSWORD_ARGON2_MEMORY_KIB',
    'PASSWORD_ARGON2_TIME_COST',
    'PASSWORD_ARGON2_PARALLELISM',
  ])('accepts the minimum positive integer for %s', (key) => {
    expect(
      validateEnvironment({ DATABASE_URL: databaseUrl, [key]: '1' }),
    ).toEqual(expect.objectContaining({ [key]: 1 }));
  });

  it.each([
    ['PASSWORD_ARGON2_MEMORY_KIB', '0'],
    ['PASSWORD_ARGON2_MEMORY_KIB', '-1'],
    ['PASSWORD_ARGON2_MEMORY_KIB', '1.5'],
    ['PASSWORD_ARGON2_MEMORY_KIB', 'not-a-number'],
    ['PASSWORD_ARGON2_MEMORY_KIB', ''],
    ['PASSWORD_ARGON2_TIME_COST', '0'],
    ['PASSWORD_ARGON2_TIME_COST', '-1'],
    ['PASSWORD_ARGON2_TIME_COST', '1.5'],
    ['PASSWORD_ARGON2_TIME_COST', 'not-a-number'],
    ['PASSWORD_ARGON2_TIME_COST', ''],
    ['PASSWORD_ARGON2_PARALLELISM', '0'],
    ['PASSWORD_ARGON2_PARALLELISM', '-1'],
    ['PASSWORD_ARGON2_PARALLELISM', '1.5'],
    ['PASSWORD_ARGON2_PARALLELISM', 'not-a-number'],
    ['PASSWORD_ARGON2_PARALLELISM', ''],
  ])('rejects invalid %s value %s', (key, value) => {
    expect(() =>
      validateEnvironment({ DATABASE_URL: databaseUrl, [key]: value }),
    ).toThrow();
  });

  it('coerces a valid PORT value to a number', () => {
    expect(
      validateEnvironment({ PORT: '4000', DATABASE_URL: databaseUrl }),
    ).toEqual({
      PORT: 4000,
      DATABASE_URL: databaseUrl,
      PASSWORD_ARGON2_MEMORY_KIB: 19456,
      PASSWORD_ARGON2_TIME_COST: 2,
      PASSWORD_ARGON2_PARALLELISM: 1,
    });
  });

  it.each(['0', '65536', 'not-a-number'])(
    'rejects invalid PORT value %s',
    (PORT) => {
      expect(() =>
        validateEnvironment({ PORT, DATABASE_URL: databaseUrl }),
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
    expect(() => validateEnvironment({ DATABASE_URL })).toThrow();
  });
});
