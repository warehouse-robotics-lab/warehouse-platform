import { NestFactory } from '@nestjs/core';
import { ConfigService } from '@nestjs/config';
import { SwaggerModule, type OpenAPIObject } from '@nestjs/swagger';
import { AppModule } from './app.module';
import { authOpenApiDocument } from './openapi/auth-openapi';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  const configService = app.get(ConfigService);

  app.enableShutdownHooks();
  SwaggerModule.setup(
    'docs',
    app,
    authOpenApiDocument as unknown as OpenAPIObject,
    { jsonDocumentUrl: 'docs-json' },
  );

  await app.listen(configService.getOrThrow<number>('PORT'));
}

bootstrap().catch((error: unknown) => {
  console.error('Не удалось запустить API', error);
  process.exit(1);
});
