import { BadRequestException } from '@nestjs/common';
import { z } from 'zod';

export type WarehouseMap =
  | null
  | boolean
  | number
  | string
  | WarehouseMap[]
  | { [key: string]: WarehouseMap };

export interface WarehouseBody {
  name: string;
  map?: WarehouseMap;
}

export interface WarehousePatchBody {
  name?: string;
  map?: WarehouseMap;
}

const jsonValueSchema = z.json();
const bodySchema = z.strictObject({
  name: z.string().optional(),
  // Validate JSON without using Zod's parsed copy, which drops __proto__ keys.
  map: z
    .custom<WarehouseMap>((value) => jsonValueSchema.safeParse(value).success)
    .optional(),
});

const uuidSchema = z
  .string()
  .length(36)
  .regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i);

function invalidRequest(): never {
  throw new BadRequestException({
    code: 'INVALID_REQUEST',
    message: 'Некорректный запрос',
  });
}

function invalidName(code: 'REQUIRED' | 'NAME_TOO_LONG'): never {
  throw new BadRequestException({
    code: 'VALIDATION_FAILED',
    message: 'Проверьте поля формы',
    fields: { name: [code] },
  });
}

function parseFields(input: unknown): WarehousePatchBody {
  const parsed = bodySchema.safeParse(input);
  if (!parsed.success) invalidRequest();

  const body = parsed.data;
  // A missing key is allowed; an explicitly supplied undefined is not JSON.
  if (
    (Object.hasOwn(body, 'name') && body.name === undefined) ||
    (Object.hasOwn(body, 'map') && body.map === undefined)
  ) {
    invalidRequest();
  }
  return body;
}

function parseName(input: string | undefined): string {
  if (input === undefined) invalidName('REQUIRED');
  if (input.includes('\u0000')) invalidRequest();

  const name = input.trim();
  if (name.length === 0) invalidName('REQUIRED');
  if ([...name].length > 100) invalidName('NAME_TOO_LONG');
  return name;
}

export function parseWarehouseBody(input: unknown): WarehouseBody {
  const body = parseFields(input === undefined ? {} : input);
  return { ...body, name: parseName(body.name) };
}

export function parseWarehousePatchBody(input: unknown): WarehousePatchBody {
  const body = parseFields(input);
  if (Object.keys(body).length === 0) invalidRequest();
  return Object.hasOwn(body, 'name')
    ? { ...body, name: parseName(body.name) }
    : body;
}

export function parseWarehouseUuid(input: unknown): string {
  const parsed = uuidSchema.safeParse(input);
  if (!parsed.success) invalidRequest();
  return parsed.data.toLowerCase();
}
