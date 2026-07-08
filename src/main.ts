import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { ConfigService } from '@nestjs/config';
import { GLOBAL_CONFIG } from './shared/constants/global-config.constant';


async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  const configService = app.get(ConfigService);

  await app.listen(configService.get<number>(GLOBAL_CONFIG.PORT) ?? 3000);
}
bootstrap();