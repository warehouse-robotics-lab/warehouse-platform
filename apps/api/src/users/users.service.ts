import { Injectable } from '@nestjs/common';
import { normalizeEmail, type User } from '@warehouse/contracts';
import { Prisma } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  EmailAlreadyTakenError,
  InvalidUserDataError,
  UserNotFoundError,
} from './users.errors';

export type CreateUserInput = {
  email: string;
  password: string;
  name: string;
};

export type UserCredentials = {
  uuid: string;
  password: string;
};

const publicUserSelect = {
  uuid: true,
  email: true,
  name: true,
  createdAt: true,
} satisfies Prisma.UserSelect;

type PublicUserRecord = Prisma.UserGetPayload<{
  select: typeof publicUserSelect;
}>;

function toPublicUser(record: PublicUserRecord): User {
  return {
    uuid: record.uuid,
    email: record.email,
    name: record.name,
    createdAt: record.createdAt.toISOString(),
  };
}

function validateAndNormalizeEmail(value: unknown): string {
  if (typeof value !== 'string') {
    throw new InvalidUserDataError('email');
  }

  const email = normalizeEmail(value);
  const atIndex = email.indexOf('@');

  if (atIndex <= 0 || atIndex === email.length - 1) {
    throw new InvalidUserDataError('email');
  }

  return email;
}

function requireNonEmptyValue(
  value: unknown,
  field: 'password' | 'name',
): string {
  // PostgreSQL btrim по умолчанию удаляет только крайние пробелы U+0020.
  if (typeof value !== 'string' || !/[^ ]/u.test(value)) {
    throw new InvalidUserDataError(field);
  }

  return value;
}

function isEmailUniqueViolation(error: unknown): boolean {
  if (
    !(error instanceof Prisma.PrismaClientKnownRequestError) ||
    error.code !== 'P2002'
  ) {
    return false;
  }

  // @prisma/adapter-pg передаёт имя нарушенного индекса в метаданных причины.
  const driverError = error.meta?.driverAdapterError as
    { cause?: { constraint?: { index?: unknown } } } | undefined;
  const index = driverError?.cause?.constraint?.index;

  return index === 'User_email_key' || index === 'User_email_lower_key';
}

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  async create(input: CreateUserInput): Promise<User> {
    const email = validateAndNormalizeEmail(input.email);
    const password = requireNonEmptyValue(input.password, 'password');
    const name = requireNonEmptyValue(input.name, 'name');

    try {
      const record = await this.prisma.user.create({
        data: { email, password, name },
        select: publicUserSelect,
      });
      return toPublicUser(record);
    } catch (error) {
      if (isEmailUniqueViolation(error)) {
        throw new EmailAlreadyTakenError();
      }

      throw error;
    }
  }

  async findByUuid(uuid: string): Promise<User | null> {
    const record = await this.prisma.user.findUnique({
      where: { uuid },
      select: publicUserSelect,
    });
    return record === null ? null : toPublicUser(record);
  }

  async findByEmail(email: string): Promise<User | null> {
    const normalizedEmail = validateAndNormalizeEmail(email);
    const record = await this.prisma.user.findUnique({
      where: { email: normalizedEmail },
      select: publicUserSelect,
    });
    return record === null ? null : toPublicUser(record);
  }

  async findCredentialsByEmail(email: string): Promise<UserCredentials | null> {
    const normalizedEmail = validateAndNormalizeEmail(email);
    const record = await this.prisma.user.findUnique({
      where: { email: normalizedEmail },
      select: { uuid: true, password: true },
    });

    return record === null
      ? null
      : { uuid: record.uuid, password: record.password };
  }

  async updatePasswordHash(uuid: string, passwordHash: string): Promise<User> {
    const password = requireNonEmptyValue(passwordHash, 'password');

    try {
      const record = await this.prisma.user.update({
        where: { uuid },
        data: { password },
        select: publicUserSelect,
      });
      return toPublicUser(record);
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2025'
      ) {
        throw new UserNotFoundError();
      }

      throw error;
    }
  }
}
