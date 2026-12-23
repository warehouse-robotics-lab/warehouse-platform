import { inspect } from 'node:util';
import { Prisma } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  EmailAlreadyTakenError,
  InvalidUserDataError,
  UserNotFoundError,
} from './users.errors';
import { type CreateUserInput, UsersService } from './users.service';

const uuid = '11111111-1111-4111-8111-111111111111';
const email = 'user@example.com';
const hashMarker = 'Test-Hash-01';
const validInput: CreateUserInput = {
  email,
  password: `  ${hashMarker}  `,
  name: '  Test User  ',
};
const publicRow = {
  uuid,
  email,
  name: validInput.name,
  createdAt: new Date('2026-12-01T10:15:30.000Z'),
};
const publicUser = {
  uuid,
  email,
  name: validInput.name,
  createdAt: '2026-12-01T10:15:30.000Z',
};
const publicSelect = {
  uuid: true,
  email: true,
  name: true,
  createdAt: true,
};
const credentialSelect = { uuid: true, password: true };
const invalidEmails = [
  '',
  '   ',
  'userexample.com',
  'user@',
  '@example.com',
  undefined,
  null,
  42,
];
const invalidValues = ['', '   ', undefined, null, 42];

function databaseError(
  code: string,
  meta?: Record<string, unknown>,
  message = 'Database operation failed',
) {
  return new Prisma.PrismaClientKnownRequestError(message, {
    code,
    clientVersion: Prisma.prismaVersion.client,
    meta,
  });
}

function uniqueConstraintError(index: string) {
  // @prisma/adapter-pg передаёт имя индекса PostgreSQL через cause.constraint.index.
  return databaseError(
    'P2002',
    {
      modelName: 'User',
      driverAdapterError: {
        cause: {
          originalCode: '23505',
          originalMessage: `Conflicting operation argument ${validInput.password}`,
          kind: 'UniqueConstraintViolation',
          table: 'User',
          constraint: { index },
        },
      },
    },
    `Database operation failed with argument ${validInput.password}`,
  );
}

describe('UsersService', () => {
  const prismaUser = {
    create: jest.fn<Promise<unknown>, [Prisma.UserCreateArgs]>(),
    findUnique: jest.fn<Promise<unknown>, [Prisma.UserFindUniqueArgs]>(),
    update: jest.fn<Promise<unknown>, [Prisma.UserUpdateArgs]>(),
  };
  let users: UsersService;

  beforeEach(() => {
    jest.resetAllMocks();
    users = new UsersService({ user: prismaUser } as unknown as PrismaService);
  });

  function expectNoDatabaseAccess(): void {
    expect(prismaUser.create).not.toHaveBeenCalled();
    expect(prismaUser.findUnique).not.toHaveBeenCalled();
    expect(prismaUser.update).not.toHaveBeenCalled();
  }

  async function expectNoHashInError(
    result: Promise<unknown>,
    marker: string,
  ): Promise<void> {
    const error: unknown = await result.catch((reason: unknown) => reason);
    // Error.cause может быть неперечислимым свойством. Проверяем весь объект ошибки.
    const diagnostic = inspect(error, {
      depth: null,
      showHidden: true,
      customInspect: false,
      maxArrayLength: null,
      maxStringLength: null,
      colors: false,
    });
    expect(diagnostic).not.toContain(marker);
  }

  describe('create', () => {
    it('normalizes email and passes only the original name and ready hash to Prisma', async () => {
      prismaUser.create.mockResolvedValue(publicRow);

      await expect(
        users.create({ ...validInput, email: '  User@Example.com  ' }),
      ).resolves.toStrictEqual(publicUser);

      expect(prismaUser.create).toHaveBeenCalledTimes(1);
      expect(prismaUser.create).toHaveBeenCalledWith({
        data: validInput,
        select: publicSelect,
      });
    });

    it.each(invalidEmails)(
      'rejects invalid email %j before writing',
      async (value) => {
        const input = {
          ...validInput,
          email: value,
        } as unknown as CreateUserInput;
        const result = users.create(input);

        await expect(result).rejects.toBeInstanceOf(InvalidUserDataError);
        await expectNoHashInError(result, hashMarker);
        expectNoDatabaseAccess();
      },
    );

    describe.each(['password', 'name'] as const)('invalid %s', (field) => {
      it.each(invalidValues)('rejects %j before writing', async (value) => {
        const input = {
          ...validInput,
          [field]: value,
        };
        const result = users.create(input);

        await expect(result).rejects.toBeInstanceOf(InvalidUserDataError);
        if (field === 'name') {
          await expectNoHashInError(result, hashMarker);
        }
        expectNoDatabaseAccess();
      });
    });

    it.each([
      { label: 'internal email space', address: 'us er@example.com' },
      {
        label: 'email longer than 254 characters',
        address: `${'a'.repeat(255)}@example.com`,
      },
      { label: 'domain without a dot', address: 'a@b' },
    ])('accepts $label at the storage boundary', async ({ address }) => {
      const input = { email: address, password: 'h', name: 'N' };
      prismaUser.create.mockResolvedValue({
        ...publicRow,
        email: address,
        name: input.name,
      });

      await expect(users.create(input)).resolves.toStrictEqual({
        ...publicUser,
        email: address,
        name: input.name,
      });
      expect(prismaUser.create).toHaveBeenCalledWith({
        data: input,
        select: publicSelect,
      });
    });

    it('preserves tab-only hash and name allowed by PostgreSQL btrim', async () => {
      const input = { email, password: '\t', name: '\t' };
      prismaUser.create.mockResolvedValue({ ...publicRow, name: '\t' });

      await expect(users.create(input)).resolves.toStrictEqual({
        ...publicUser,
        name: '\t',
      });
      expect(prismaUser.create).toHaveBeenCalledWith({
        data: input,
        select: publicSelect,
      });
    });

    it.each(['User_email_key', 'User_email_lower_key'])(
      'maps a violation of %s to an email already taken error',
      async (index) => {
        const error = uniqueConstraintError(index);
        prismaUser.create.mockRejectedValue(error);

        const result = users.create(validInput);

        await expect(result).rejects.toBeInstanceOf(EmailAlreadyTakenError);
        await expectNoHashInError(result, hashMarker);
        expect(prismaUser.create).toHaveBeenCalledTimes(1);
      },
    );

    it('preserves a uniqueness error on an unrelated index', async () => {
      const error = uniqueConstraintError('User_pkey');
      prismaUser.create.mockRejectedValue(error);

      await expect(users.create(validInput)).rejects.toMatchObject({
        code: 'P2002',
        meta: error.meta,
      });
    });

    it('preserves an unexpected storage error', async () => {
      const error = databaseError('P2021');
      prismaUser.create.mockRejectedValue(error);

      await expect(users.create(validInput)).rejects.toMatchObject({
        code: 'P2021',
      });
    });
  });

  describe('reading users', () => {
    it('returns exactly the public representation by uuid', async () => {
      prismaUser.findUnique.mockResolvedValue(publicRow);

      await expect(users.findByUuid(uuid)).resolves.toStrictEqual(publicUser);
      expect(prismaUser.findUnique).toHaveBeenCalledWith({
        where: { uuid },
        select: publicSelect,
      });
    });

    it('returns exactly the public representation by normalized email', async () => {
      prismaUser.findUnique.mockResolvedValue(publicRow);

      await expect(
        users.findByEmail('  USER@Example.com  '),
      ).resolves.toStrictEqual(publicUser);
      expect(prismaUser.findUnique).toHaveBeenCalledWith({
        where: { email },
        select: publicSelect,
      });
    });

    it('returns exactly uuid and the unchanged hash by normalized email', async () => {
      const credentials = { uuid, password: validInput.password };
      prismaUser.findUnique.mockResolvedValue(credentials);

      await expect(
        users.findCredentialsByEmail('  USER@Example.com  '),
      ).resolves.toStrictEqual(credentials);
      expect(prismaUser.findUnique).toHaveBeenCalledWith({
        where: { email },
        select: credentialSelect,
      });
    });

    it.each([
      {
        method: 'findByUuid' as const,
        input: uuid,
        where: { uuid },
        select: publicSelect,
      },
      {
        method: 'findByEmail' as const,
        input: email,
        where: { email },
        select: publicSelect,
      },
      {
        method: 'findCredentialsByEmail' as const,
        input: email,
        where: { email },
        select: credentialSelect,
      },
    ])(
      'returns null from $method when the record is missing',
      async ({ method, input, where, select }) => {
        prismaUser.findUnique.mockResolvedValue(null);

        await expect(users[method](input)).resolves.toBeNull();
        expect(prismaUser.findUnique).toHaveBeenCalledWith({ where, select });
      },
    );

    describe.each(['findByEmail', 'findCredentialsByEmail'] as const)(
      '%s',
      (method) => {
        it.each(invalidEmails)(
          'rejects invalid email %j before querying',
          async (value) => {
            await expect(
              users[method](value as unknown as string),
            ).rejects.toBeInstanceOf(InvalidUserDataError);
            expectNoDatabaseAccess();
          },
        );

        it.each([
          { label: 'internal email space', address: 'us er@example.com' },
          {
            label: 'email longer than 254 characters',
            address: `${'a'.repeat(255)}@example.com`,
          },
        ])('accepts $label at the storage boundary', async ({ address }) => {
          const credentials = { uuid, password: validInput.password };
          const isPublicRead = method === 'findByEmail';
          prismaUser.findUnique.mockResolvedValue(
            isPublicRead ? { ...publicRow, email: address } : credentials,
          );

          await expect(users[method](address)).resolves.toStrictEqual(
            isPublicRead ? { ...publicUser, email: address } : credentials,
          );
          expect(prismaUser.findUnique).toHaveBeenCalledWith({
            where: { email: address },
            select: isPublicRead ? publicSelect : credentialSelect,
          });
        });
      },
    );

    it.each([
      ['findByUuid', uuid],
      ['findByEmail', email],
      ['findCredentialsByEmail', email],
    ] as const)(
      'preserves an unexpected storage error in %s',
      async (method, input) => {
        prismaUser.findUnique.mockRejectedValue(databaseError('P2021'));

        await expect(users[method](input)).rejects.toMatchObject({
          code: 'P2021',
        });
      },
    );
  });

  describe('updatePasswordHash', () => {
    const replacementHashMarker = 'replacement-Hash-02';
    const newHash = `  ${replacementHashMarker}  `;

    it.each([newHash, '\t'])(
      'writes only the unchanged replacement hash %j and returns the public representation',
      async (hash) => {
        prismaUser.update.mockResolvedValue(publicRow);

        await expect(
          users.updatePasswordHash(uuid, hash),
        ).resolves.toStrictEqual(publicUser);
        expect(prismaUser.update).toHaveBeenCalledTimes(1);
        expect(prismaUser.update).toHaveBeenCalledWith({
          where: { uuid },
          data: { password: hash },
          select: publicSelect,
        });
      },
    );

    it.each(invalidValues)(
      'rejects invalid replacement hash %j before writing',
      async (value) => {
        await expect(
          users.updatePasswordHash(uuid, value as unknown as string),
        ).rejects.toBeInstanceOf(InvalidUserDataError);
        expectNoDatabaseAccess();
      },
    );

    it('maps a missing update target to the user not found error', async () => {
      prismaUser.update.mockRejectedValue(
        databaseError(
          'P2025',
          { modelName: 'User', cause: `Update argument ${newHash}` },
          `Update failed with argument ${newHash}`,
        ),
      );

      const result = users.updatePasswordHash(uuid, newHash);

      await expect(result).rejects.toBeInstanceOf(UserNotFoundError);
      await expectNoHashInError(result, replacementHashMarker);
      expect(prismaUser.update).toHaveBeenCalledTimes(1);
    });

    it('preserves an unexpected update error', async () => {
      prismaUser.update.mockRejectedValue(databaseError('P2021'));

      await expect(
        users.updatePasswordHash(uuid, newHash),
      ).rejects.toMatchObject({
        code: 'P2021',
      });
    });
  });
});
