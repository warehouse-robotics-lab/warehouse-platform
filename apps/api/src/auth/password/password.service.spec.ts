import { ConfigService } from '@nestjs/config';
import * as argon2 from 'argon2';

import { PasswordService } from './password.service';

const currentParameters = {
  type: argon2.argon2id,
  memoryCost: 32,
  timeCost: 2,
  parallelism: 1,
};

const outdatedParameters = {
  type: argon2.argon2id,
  memoryCost: 16,
  timeCost: 1,
  parallelism: 1,
};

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

  it('returns a replacement hash only after verifying an outdated hash', async () => {
    const password = 'Ab1!defg';
    const outdatedHash = await argon2.hash(password, outdatedParameters);

    const result = await service.verify(password, outdatedHash);

    expect(result.verified).toBe(true);
    expect(result.replacementHash).toEqual(expect.any(String));
    await expect(
      argon2.verify(result.replacementHash!, password),
    ).resolves.toBe(true);
    expect(argon2.needsRehash(result.replacementHash!, currentParameters)).toBe(
      false,
    );
  });

  it('does not return a replacement hash when an outdated hash rejects the password', async () => {
    const outdatedHash = await argon2.hash('Ab1!defg', outdatedParameters);

    const result = await service.verify('Wrong1!pass', outdatedHash);

    expect(result.verified).toBe(false);
    expect(result).not.toHaveProperty('replacementHash');
  });

  it('does not replace a hash that already uses the current parameters', async () => {
    const hash = await service.hash('Ab1!defg');

    const result = await service.verify('Ab1!defg', hash);

    expect(result.verified).toBe(true);
    expect(result).not.toHaveProperty('replacementHash');
  });

  it('runs the dummy check with current parameters and always rejects', async () => {
    const verify = jest.spyOn(argon2, 'verify').mockResolvedValue(true);
    const password = 'Ab1!defg';

    await expect(service.verifyDummyPassword(password)).resolves.toBe(false);

    expect(verify).toHaveBeenCalledTimes(1);
    const [dummyHash, checkedPassword] = verify.mock.calls[0];
    expect(checkedPassword).toBe(password);
    expect(argon2.needsRehash(dummyHash, currentParameters)).toBe(false);
  });

  it('creates one dummy hash during initialization and reuses it', async () => {
    const hash = jest.spyOn(argon2, 'hash');
    const verify = jest.spyOn(argon2, 'verify').mockResolvedValue(true);
    const initializedService = new PasswordService(createConfigService());
    await initializedService.onModuleInit();

    await expect(
      initializedService.verifyDummyPassword('first password'),
    ).resolves.toBe(false);
    await expect(
      initializedService.verifyDummyPassword('second password'),
    ).resolves.toBe(false);

    expect(hash).toHaveBeenCalledTimes(1);
    expect(verify).toHaveBeenCalledTimes(2);
    expect(verify.mock.calls[0][0]).toBe(verify.mock.calls[1][0]);
  });
});
