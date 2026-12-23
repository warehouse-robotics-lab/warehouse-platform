import { ConfigModule } from '@nestjs/config';
import { Test, TestingModule } from '@nestjs/testing';
import { userSchema } from '@warehouse/contracts';
import type { User as StoredUser } from '../src/generated/prisma/client';
import { PrismaService } from '../src/prisma/prisma.service';
import {
  EmailAlreadyTakenError,
  InvalidUserDataError,
  UserNotFoundError,
} from '../src/users/users.errors';
import { UsersModule } from '../src/users/users.module';
import { type CreateUserInput, UsersService } from '../src/users/users.service';

const email = 'user@example.com';
const validInput: CreateUserInput = {
  email,
  password: '  Test-Hash-01  ',
  name: '  Test User  ',
};
const missingUuid = '33333333-3333-4333-8333-333333333333';
const initialCreatedAt = new Date('2026-01-01T10:00:00.000Z');
const initialUpdatedAt = new Date('2026-01-02T10:00:00.000Z');
const invalidValues = ['', '   ', undefined, null, 42];

function publicRepresentation(row: StoredUser) {
  return {
    uuid: row.uuid,
    email: row.email,
    name: row.name,
    createdAt: row.createdAt.toISOString(),
  };
}

describe('UsersService integration', () => {
  let moduleFixture: TestingModule;
  let prisma: PrismaService;
  let users: UsersService;

  beforeAll(async () => {
    moduleFixture = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({ isGlobal: true, ignoreEnvFile: true }),
        UsersModule,
      ],
    }).compile();
    await moduleFixture.init();
    prisma = moduleFixture.get(PrismaService);
    users = moduleFixture.get(UsersService);
  });

  beforeEach(async () => {
    await prisma.user.deleteMany();
  });

  afterAll(async () => {
    if (moduleFixture) {
      await moduleFixture.close();
    }
  });

  function seedUser(overrides: Partial<CreateUserInput> = {}) {
    return prisma.user.create({
      data: {
        ...validInput,
        ...overrides,
        createdAt: initialCreatedAt,
        updatedAt: initialUpdatedAt,
      },
    });
  }

  function snapshot() {
    return prisma.user.findMany({ orderBy: { uuid: 'asc' } });
  }

  describe('create', () => {
    it('stores the normalized email, original ready hash and name, and generated fields', async () => {
      const operation = users.create({
        ...validInput,
        email: '  User@Example.com  ',
      });

      await expect(operation).resolves.toMatchObject({
        email,
        name: validInput.name,
      });

      const result = await operation;
      const rows = await snapshot();
      expect(rows).toHaveLength(1);
      const { updatedAt, ...storedUser } = rows[0];
      expect(storedUser).toStrictEqual({
        ...validInput,
        uuid: result.uuid,
        createdAt: new Date(result.createdAt),
      });
      expect(result).toStrictEqual(publicRepresentation(rows[0]));
      expect(userSchema.safeParse(result).success).toBe(true);
      expect(updatedAt).toBeInstanceOf(Date);
      expect(Number.isFinite(updatedAt.getTime())).toBe(true);
    });

    it.each([
      '',
      '   ',
      'userexample.com',
      'user@',
      '@example.com',
      undefined,
      null,
      42,
    ])('rejects invalid email %j without creating a row', async (value) => {
      await expect(
        users.create({
          ...validInput,
          email: value,
        } as unknown as CreateUserInput),
      ).rejects.toBeInstanceOf(InvalidUserDataError);
      await expect(prisma.user.count()).resolves.toBe(0);
    });

    describe.each(['password', 'name'] as const)('invalid %s', (field) => {
      it.each(invalidValues)(
        'rejects %j without creating a row',
        async (value) => {
          await expect(
            users.create({
              ...validInput,
              [field]: value,
            }),
          ).rejects.toBeInstanceOf(InvalidUserDataError);
          await expect(prisma.user.count()).resolves.toBe(0);
        },
      );
    });

    it.each([
      { label: 'internal email space', address: 'us er@example.com' },
      {
        label: 'email longer than 254 characters',
        address: `${'a'.repeat(255)}@example.com`,
      },
    ])('accepts $label at the storage boundary', async ({ address }) => {
      const input = { email: address, password: 'h', name: 'N' };
      const operation = users.create(input);
      await expect(operation).resolves.toMatchObject({
        email: address,
        name: input.name,
      });
      const result = await operation;
      const rows = await snapshot();
      expect(rows).toHaveLength(1);
      expect(rows[0]).toMatchObject(input);
      expect(result).toStrictEqual(publicRepresentation(rows[0]));
      expect(userSchema.safeParse(result).success).toBe(true);
    });

    it('preserves tab-only hash and name accepted by btrim', async () => {
      const input = { email, password: '\t', name: '\t' };
      const operation = users.create(input);
      await expect(operation).resolves.toMatchObject({
        email,
        name: '\t',
      });
      const result = await operation;
      const rows = await snapshot();
      expect(rows).toHaveLength(1);
      expect(rows[0]).toMatchObject(input);
      expect(result).toStrictEqual(publicRepresentation(rows[0]));
      expect(userSchema.safeParse(result).success).toBe(true);
    });

    it.each([email, '  USER@EXAMPLE.COM  '])(
      'rejects duplicate email %j and preserves the existing record',
      async (duplicateEmail) => {
        const existing = await seedUser();

        await expect(
          users.create({
            email: duplicateEmail,
            password: 'different-hash',
            name: 'Different User',
          }),
        ).rejects.toBeInstanceOf(EmailAlreadyTakenError);

        await expect(snapshot()).resolves.toStrictEqual([existing]);
      },
    );

    it('maps a conflict on the functional email index and preserves the existing record', async () => {
      // Точный email отличается, поэтому конфликт возможен только по lower(btrim(email)).
      const existing = await seedUser({ email: ' User@Example.com ' });

      await expect(
        users.create({
          email,
          password: 'different-hash',
          name: 'Different User',
        }),
      ).rejects.toBeInstanceOf(EmailAlreadyTakenError);

      await expect(snapshot()).resolves.toStrictEqual([existing]);
    });

    it('creates exactly one record for concurrent requests with the same normalized email', async () => {
      const inputs = [
        { email, password: 'first-hash', name: 'First User' },
        {
          email: '  USER@EXAMPLE.COM  ',
          password: 'second-hash',
          name: 'Second User',
        },
      ];
      const outcomes = await Promise.allSettled(
        inputs.map((input) => users.create(input)),
      );
      const succeeded = outcomes.filter(
        (outcome) => outcome.status === 'fulfilled',
      );
      const rejected = outcomes.filter(
        (outcome) => outcome.status === 'rejected',
      );

      expect(succeeded).toHaveLength(1);
      expect(rejected).toHaveLength(1);
      expect(rejected[0].reason).toBeInstanceOf(EmailAlreadyTakenError);

      const winnerIndex = outcomes.findIndex(
        (outcome) => outcome.status === 'fulfilled',
      );
      const rows = await snapshot();
      expect(rows).toHaveLength(1);
      expect(rows[0]).toMatchObject({ ...inputs[winnerIndex], email });
      expect(succeeded[0].value).toStrictEqual(publicRepresentation(rows[0]));
    });
  });

  describe('reading users', () => {
    let first: StoredUser;
    let second: StoredUser;
    let originalRecords: StoredUser[];

    beforeEach(async () => {
      first = await seedUser();
      second = await seedUser({
        email: 'another@example.com',
        password: '  second-hash  ',
        name: 'Another User',
      });
      originalRecords = await snapshot();
    });

    it('finds the requested uuid and returns only the public representation', async () => {
      await expect(users.findByUuid(second.uuid)).resolves.toStrictEqual(
        publicRepresentation(second),
      );
      await expect(users.findByUuid(first.uuid)).resolves.toStrictEqual(
        publicRepresentation(first),
      );
      await expect(snapshot()).resolves.toStrictEqual(originalRecords);
    });

    it('finds the requested normalized email and returns only the public representation', async () => {
      await expect(
        users.findByEmail('  ANOTHER@Example.com  '),
      ).resolves.toStrictEqual(publicRepresentation(second));
      await expect(
        users.findByEmail('  USER@Example.com  '),
      ).resolves.toStrictEqual(publicRepresentation(first));
      await expect(snapshot()).resolves.toStrictEqual(originalRecords);
    });

    it('returns only uuid and the unchanged hash for the requested normalized email', async () => {
      await expect(
        users.findCredentialsByEmail('  ANOTHER@Example.com  '),
      ).resolves.toStrictEqual({
        uuid: second.uuid,
        password: second.password,
      });
      await expect(snapshot()).resolves.toStrictEqual(originalRecords);
    });

    it.each([
      ['findByUuid', missingUuid],
      ['findByEmail', 'unknown@example.com'],
      ['findCredentialsByEmail', '  UNKNOWN@Example.com  '],
    ] as const)(
      'returns null from %s for a missing record',
      async (method, input) => {
        await expect(users[method](input)).resolves.toBeNull();
        await expect(snapshot()).resolves.toStrictEqual(originalRecords);
      },
    );

    it.each(['findByEmail', 'findCredentialsByEmail'] as const)(
      '%s rejects an invalid email without changing records',
      async (method) => {
        await expect(users[method]('  @example.com  ')).rejects.toBeInstanceOf(
          InvalidUserDataError,
        );
        await expect(snapshot()).resolves.toStrictEqual(originalRecords);
      },
    );
  });

  describe('updatePasswordHash', () => {
    const newHash = '  replacement-Hash-02  ';
    let existing: StoredUser;
    let other: StoredUser;
    let originalRecords: StoredUser[];

    beforeEach(async () => {
      existing = await seedUser();
      other = await seedUser({
        email: 'other@example.com',
        password: 'other-hash',
        name: 'Other User',
      });
      originalRecords = await snapshot();
    });

    it.each([newHash, '\t'])(
      'updates only the selected hash %j and updatedAt and returns the public representation',
      async (hash) => {
        await expect(
          users.updatePasswordHash(existing.uuid, hash),
        ).resolves.toStrictEqual(publicRepresentation(existing));

        const rows = await snapshot();
        expect(rows).toHaveLength(2);
        const updated = rows.find((row) => row.uuid === existing.uuid);
        expect(updated).toStrictEqual({
          ...existing,
          password: hash,
          updatedAt: updated?.updatedAt,
        });
        expect(updated?.updatedAt.getTime()).toBeGreaterThan(
          existing.updatedAt.getTime(),
        );
        expect(rows.find((row) => row.uuid === other.uuid)).toStrictEqual(
          other,
        );
      },
    );

    it.each(invalidValues)(
      'rejects replacement hash %j without changing records',
      async (value) => {
        await expect(
          users.updatePasswordHash(existing.uuid, value as unknown as string),
        ).rejects.toBeInstanceOf(InvalidUserDataError);
        await expect(snapshot()).resolves.toStrictEqual(originalRecords);
      },
    );

    it('rejects an update for a missing uuid without creating or changing records', async () => {
      await expect(
        users.updatePasswordHash(missingUuid, newHash),
      ).rejects.toBeInstanceOf(UserNotFoundError);
      await expect(snapshot()).resolves.toStrictEqual(originalRecords);
    });
  });
});
