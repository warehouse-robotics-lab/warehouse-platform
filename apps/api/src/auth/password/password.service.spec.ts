import { ConfigService } from '@nestjs/config';
import * as argon2 from 'argon2';

import { PasswordService } from './password.service';

type Argon2TestParameters = Required<
  Pick<argon2.HashOptions, 'type' | 'memoryCost' | 'timeCost' | 'parallelism'>
>;

jest.mock('argon2', () => {
  const actual = jest.requireActual<typeof import('argon2')>('argon2');

  return {
    ...actual,
    hash: jest.fn(actual.hash),
    verify: jest.fn(actual.verify),
  };
});

const currentParameters = {
  type: argon2.argon2id,
  memoryCost: 32,
  timeCost: 3,
  parallelism: 2,
} satisfies Argon2TestParameters;

const outdatedParameterCases = [
  {
    parameter: 'memoryCost',
    options: {
      ...currentParameters,
      memoryCost: 16,
    },
  },
  {
    parameter: 'timeCost',
    options: {
      ...currentParameters,
      timeCost: 2,
    },
  },
  {
    parameter: 'parallelism',
    options: {
      ...currentParameters,
      parallelism: 1,
    },
  },
];

function createConfigService(): ConfigService {
  return {
    getOrThrow: jest.fn((key: string) => {
      const values: Record<string, number> = {
        PASSWORD_ARGON2_MEMORY_KIB: currentParameters.memoryCost,
        PASSWORD_ARGON2_TIME_COST: currentParameters.timeCost,
        PASSWORD_ARGON2_PARALLELISM: currentParameters.parallelism,
      };
      return values[key];
    }),
  } as unknown as ConfigService;
}

describe('PasswordService', () => {
  let service: PasswordService;

  beforeEach(async () => {
    service = new PasswordService(createConfigService());
    await service.onModuleInit();
  });

  afterEach(() => {
    jest.restoreAllMocks();
    const actual = jest.requireActual<typeof import('argon2')>('argon2');
    jest.mocked(argon2.hash).mockClear().mockImplementation(actual.hash);
    jest.mocked(argon2.verify).mockClear().mockImplementation(actual.verify);
  });

  it('creates an Argon2id hash that verifies the original password', async () => {
    const password = '  Ab1!def  ';
    const originalPassword = password;

    const hash = await service.hash(password);

    expect(hash).toMatch(/^\$argon2id\$/);
    expect(argon2.needsRehash(hash, currentParameters)).toBe(false);
    await expect(argon2.verify(hash, password)).resolves.toBe(true);
    expect(password).toBe(originalPassword);
  });

  it('verifies an existing short password without reapplying registration rules', async () => {
    const password = 'old';
    const hash = await argon2.hash(password, currentParameters);

    await expect(service.verify(password, hash)).resolves.toEqual({
      verified: true,
    });
  });

  it('accepts the matching password and rejects a different password', async () => {
    const hash = await service.hash('Ab1!defg');

    await expect(service.verify('Ab1!defg', hash)).resolves.toEqual({
      verified: true,
    });
    await expect(service.verify('Ab1!defh', hash)).resolves.toEqual({
      verified: false,
    });
  });

  it('compares leading and trailing spaces without normalization', async () => {
    const password = '  Ab1!def  ';
    const hash = await service.hash(password);

    await expect(service.verify(password, hash)).resolves.toEqual({
      verified: true,
    });
    await expect(service.verify(password.trim(), hash)).resolves.toEqual({
      verified: false,
    });
    expect(password).toBe('  Ab1!def  ');
  });

  it('does not normalize canonically equivalent Unicode password strings', async () => {
    const composedPassword = 'Ab1!café';
    const decomposedPassword = 'Ab1!cafe\u0301';
    const hash = await service.hash(composedPassword);

    await expect(service.verify(composedPassword, hash)).resolves.toEqual({
      verified: true,
    });
    await expect(service.verify(decomposedPassword, hash)).resolves.toEqual({
      verified: false,
    });
  });

  it('hashes decomposed Unicode as-is without normalizing it to NFC', async () => {
    const decomposedPassword = 'Ab1!cafe\u0301';
    const normalizedPassword = decomposedPassword.normalize('NFC');

    const hash = await service.hash(decomposedPassword);

    await expect(argon2.verify(hash, decomposedPassword)).resolves.toBe(true);
    await expect(argon2.verify(hash, normalizedPassword)).resolves.toBe(false);
  });

  it.each(outdatedParameterCases)(
    'returns a replacement hash when only $parameter is outdated',
    async ({ options }) => {
      const password = '  Ab1!cafe\u0301  ';
      const normalizedPassword = password.normalize('NFC');
      const outdatedHash = await argon2.hash(password, options);
      const hash = jest.mocked(argon2.hash);
      hash.mockClear();

      const result = await service.verify(password, outdatedHash);

      expect(result.verified).toBe(true);
      expect(result.replacementHash).toEqual(expect.any(String));
      expect(result.replacementHash).toMatch(/^\$argon2id\$/);
      expect(hash).toHaveBeenCalledTimes(1);
      await expect(
        argon2.verify(result.replacementHash!, password),
      ).resolves.toBe(true);
      await expect(
        argon2.verify(result.replacementHash!, password.trim()),
      ).resolves.toBe(false);
      await expect(
        argon2.verify(result.replacementHash!, normalizedPassword),
      ).resolves.toBe(false);
      expect(
        argon2.needsRehash(result.replacementHash!, currentParameters),
      ).toBe(false);
    },
  );

  it('does not return a replacement hash when an outdated hash rejects the password', async () => {
    const outdatedHash = await argon2.hash(
      'Ab1!defg',
      outdatedParameterCases[0].options,
    );
    const hash = jest.mocked(argon2.hash);
    hash.mockClear();

    const result = await service.verify('Wrong1!pass', outdatedHash);

    expect(result.verified).toBe(false);
    expect(result).not.toHaveProperty('replacementHash');
    expect(hash).not.toHaveBeenCalled();
  });

  it('does not replace a hash that already uses the current parameters', async () => {
    const hash = await service.hash('Ab1!defg');
    const hashAgain = jest.mocked(argon2.hash);
    hashAgain.mockClear();

    const result = await service.verify('Ab1!defg', hash);

    expect(result.verified).toBe(true);
    expect(result).not.toHaveProperty('replacementHash');
    expect(hashAgain).not.toHaveBeenCalled();
  });

  it.each([true, false])(
    'always rejects the dummy check when argon2.verify returns %s',
    async (verificationResult) => {
      const verify = jest.mocked(argon2.verify);
      verify.mockClear().mockResolvedValue(verificationResult);
      const password = 'Ab1!defg';

      await expect(service.verifyDummyPassword(password)).resolves.toBe(false);

      expect(verify).toHaveBeenCalledTimes(1);
      const [dummyHash, checkedPassword] = verify.mock.calls[0];
      expect(dummyHash).toMatch(/^\$argon2id\$/);
      expect(checkedPassword).toBe(password);
      expect(argon2.needsRehash(dummyHash, currentParameters)).toBe(false);
    },
  );

  it('creates one Argon2id dummy hash on init and reuses it for two checks', async () => {
    const hash = jest.mocked(argon2.hash);
    const verify = jest.mocked(argon2.verify);
    hash.mockClear();
    verify.mockClear().mockResolvedValue(false);
    const initializedService = new PasswordService(createConfigService());
    await initializedService.onModuleInit();

    expect(hash).toHaveBeenCalledTimes(1);

    await expect(
      initializedService.verifyDummyPassword('first password'),
    ).resolves.toBe(false);
    await expect(
      initializedService.verifyDummyPassword('second password'),
    ).resolves.toBe(false);

    expect(hash).toHaveBeenCalledTimes(1);
    expect(verify).toHaveBeenCalledTimes(2);
    const [dummyHash] = verify.mock.calls[0];
    expect(dummyHash).toMatch(/^\$argon2id\$/);
    expect(argon2.needsRehash(dummyHash, currentParameters)).toBe(false);
    expect(verify.mock.calls[1][0]).toBe(dummyHash);
  });
});
