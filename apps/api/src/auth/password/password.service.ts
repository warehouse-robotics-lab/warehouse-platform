import { randomBytes } from 'node:crypto';
import { Injectable, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as argon2 from 'argon2';

@Injectable()
export class PasswordService implements OnModuleInit {
  private readonly options: argon2.HashOptions;
  private dummyHash: string | undefined;

  constructor(configService: ConfigService) {
    this.options = {
      type: argon2.argon2id,
      memoryCost: configService.getOrThrow<number>(
        'PASSWORD_ARGON2_MEMORY_KIB',
      ),
      timeCost: configService.getOrThrow<number>('PASSWORD_ARGON2_TIME_COST'),
      parallelism: configService.getOrThrow<number>(
        'PASSWORD_ARGON2_PARALLELISM',
      ),
    };
  }

  async onModuleInit(): Promise<void> {
    if (this.dummyHash === undefined) {
      const dummySecret = randomBytes(32).toString('hex');
      this.dummyHash = await argon2.hash(dummySecret, this.options);
    }
  }

  hash(password: string): Promise<string> {
    return argon2.hash(password, this.options);
  }

  async verify(
    password: string,
    storedHash: string,
  ): Promise<{ verified: boolean; replacementHash?: string }> {
    const verified = await argon2.verify(storedHash, password);

    if (!verified) {
      return { verified: false };
    }

    if (!argon2.needsRehash(storedHash, this.options)) {
      return { verified: true };
    }

    return {
      verified: true,
      replacementHash: await this.hash(password),
    };
  }

  async verifyDummyPassword(password: string): Promise<boolean> {
    if (this.dummyHash === undefined) {
      throw new Error('PasswordService has not been initialized');
    }

    await argon2.verify(this.dummyHash, password);
    return false;
  }
}
