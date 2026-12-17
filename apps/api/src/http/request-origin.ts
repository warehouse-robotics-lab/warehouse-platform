import type { Request } from 'express';

const changingMethods = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

function parseHttpOrigin(value: string): string | undefined {
  if (!/^https?:\/\/[^/?#]/i.test(value) || /[\s\\]/u.test(value)) {
    return undefined;
  }

  const url = URL.parse(value);
  if (
    url &&
    (url.protocol === 'http:' || url.protocol === 'https:') &&
    !url.username &&
    !url.password
  ) {
    return url.origin;
  }
}

export function createOriginCheck(trustedOrigins: readonly string[]) {
  // Конфигурация передаёт проверенные источники в формате URL.origin.
  const allowedOrigins = new Set(trustedOrigins);

  return (request: Request): boolean => {
    if (!changingMethods.has(request.method)) {
      return true;
    }

    const headers = request.headersDistinct;
    const source = headers.origin ?? headers.referer;
    if (source?.length !== 1) {
      return false;
    }

    if (headers.origin && source[0].includes(',')) {
      return false;
    }

    const origin = parseHttpOrigin(source[0]);
    return origin !== undefined && allowedOrigins.has(origin);
  };
}
