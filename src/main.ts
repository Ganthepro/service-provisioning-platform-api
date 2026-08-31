import './tracing'; // must stay first: starts OpenTelemetry before Nest loads `http`
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { ConfigService } from '@nestjs/config';
import { GLOBAL_CONFIG } from './shared/constants/global-config.constant';
import { ValidationPipe } from '@nestjs/common/pipes/validation.pipe';
import { RequestMethod } from '@nestjs/common/enums/request-method.enum';
import { HttpStatus } from '@nestjs/common/enums/http-status.enum';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { HttpExceptionFilter } from './shared/filters/http-exception.filter';

async function bootstrap() {
  const configService = new ConfigService();
  const app = await NestFactory.create(AppModule);

  app.useGlobalPipes(
    new ValidationPipe({
      transform: true,
      disableErrorMessages: !configService.getOrThrow<boolean>(
        GLOBAL_CONFIG.IS_DEVELOPMENT,
      ),
      whitelist: true,
      forbidNonWhitelisted: false,
    }),
  );
  app.useGlobalFilters(new HttpExceptionFilter());
  app.enableCors({
    origin: configService.getOrThrow<string>(GLOBAL_CONFIG.CORS_ALLOW_ORIGIN),
    methods: ['GET', 'POST', 'PATCH', 'DELETE', 'PUT'],
    optionsSuccessStatus: HttpStatus.OK,
    exposedHeaders: 'Authorization',
  });
  app.setGlobalPrefix('api', {
    exclude: [{ path: '', method: RequestMethod.GET }],
  });

  if (configService.getOrThrow<string>(GLOBAL_CONFIG.IS_DEVELOPMENT)) {
    const config = new DocumentBuilder()
      .addBearerAuth()
      .setTitle('NextGen AI Camp API')
      .setDescription('This is the NextGen AI Camp API documentation')
      .setVersion('dev')
      .build();
    const documentFactory = () => SwaggerModule.createDocument(app, config);
    SwaggerModule.setup('docs', app, documentFactory, {
      jsonDocumentUrl: '/docs/json',
    });
  }

  await app.listen(configService.get<number>(GLOBAL_CONFIG.PORT) ?? 3000);
}
bootstrap();
