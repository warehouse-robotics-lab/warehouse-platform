import { z } from "zod";

const utcTimestampSchema = z.iso
  .datetime({ offset: true })
  .refine((value) => /(?:Z|\+00:00)$/.test(value))
  .meta({
    description: "Дата и время в ISO 8601 UTC.",
    example: "2026-11-30T12:00:00Z",
  });

export const userSchema = z.strictObject({
  uuid: z.uuid(),
  email: z.string(),
  name: z.string(),
  createdAt: utcTimestampSchema,
});

export const userResponseSchema = z.strictObject({
  user: userSchema,
});

export type User = z.infer<typeof userSchema>;
export type UserResponse = z.infer<typeof userResponseSchema>;
