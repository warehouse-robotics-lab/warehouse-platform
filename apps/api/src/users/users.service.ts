import { Injectable } from '@nestjs/common';
import type { User } from '@warehouse/contracts';
import { PrismaService } from '../prisma/prisma.service';

export type CreateUserInput = {
  email: string;
  password: string;
  name: string;
};

export type UserCredentials = {
  uuid: string;
  password: string;
};

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  // Временная граница для test-first. Реализация после ревью спецификации и тестов.
  create(input: CreateUserInput): Promise<User> {
    void input;
    return Promise.reject(new Error('UsersService.create is not implemented'));
  }

  findByUuid(uuid: string): Promise<User | null> {
    void uuid;
    return Promise.reject(
      new Error('UsersService.findByUuid is not implemented'),
    );
  }

  findByEmail(email: string): Promise<User | null> {
    void email;
    return Promise.reject(
      new Error('UsersService.findByEmail is not implemented'),
    );
  }

  findCredentialsByEmail(email: string): Promise<UserCredentials | null> {
    void email;
    return Promise.reject(
      new Error('UsersService.findCredentialsByEmail is not implemented'),
    );
  }

  updatePasswordHash(uuid: string, passwordHash: string): Promise<User> {
    void uuid;
    void passwordHash;
    return Promise.reject(
      new Error('UsersService.updatePasswordHash is not implemented'),
    );
  }
}
