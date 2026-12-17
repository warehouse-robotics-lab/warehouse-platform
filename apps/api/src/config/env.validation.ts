import { z } from 'zod';

const positiveInteger = z.coerce.number().int().positive();

const environmentSchema = z
  .object({
    PORT: z.coerce.number().int().min(1).max(65535).default(3001),
    DATABASE_URL: z
      .string()
      .min(1)
      .regex(
        /^postgres(ql)?:\/\/.+/,
        'DATABASE_URL must be a PostgreSQL connection string',
      ),
    PASSWORD_ARGON2_MEMORY_KIB: positiveInteger.default(19456),
    PASSWORD_ARGON2_TIME_COST: positiveInteger.default(2),
    PASSWORD_ARGON2_PARALLELISM: positiveInteger.default(1),
  })
  .refine(
    ({ PASSWORD_ARGON2_MEMORY_KIB, PASSWORD_ARGON2_PARALLELISM }) =>
      PASSWORD_ARGON2_MEMORY_KIB >= 8 * PASSWORD_ARGON2_PARALLELISM,
    {
      message:
        'PASSWORD_ARGON2_MEMORY_KIB must be at least 8 times PASSWORD_ARGON2_PARALLELISM',
      path: ['PASSWORD_ARGON2_MEMORY_KIB'],
    },
  );

export type Environment = z.infer<typeof environmentSchema>;

export function validateEnvironment(
  config: Record<string, unknown>,
): Environment {
  return environmentSchema.parse(config);
}
