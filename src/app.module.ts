import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { dotenvConfig } from './shared/config/dotenv.config';
import { GLOBAL_CONFIG } from './shared/constants/global-config.constant';
import { MongooseModule } from '@nestjs/mongoose/dist/mongoose.module';
import { KubernetesModule } from './kubernetes/kubernetes.module';
import { UsersModule } from './users/users.module';
import { TemplatesModule } from './templates/templates.module';
import { MicroservicesModule } from './microservices/microservices.module';
import { JobModule } from './jobs/job.module';
import { JenkinsModule } from './jenkins/jenkins.module';
import { GrafanaModule } from './grafana/grafana.module';

@Module({
  imports: [
    UsersModule,
    TemplatesModule,
    MicroservicesModule,
    JobModule,
    KubernetesModule,
    GrafanaModule,
    MongooseModule.forRootAsync({
      useFactory: (configService: ConfigService) => ({
        uri: configService.getOrThrow<string>(GLOBAL_CONFIG.MONGO_URI),
      }),
      inject: [ConfigService],
    }),
    ConfigModule.forRoot({
      isGlobal: true,
      validationSchema: dotenvConfig,
      envFilePath: '.env',
      validationOptions: {
        abortEarly: true,
      },
    }),
    JenkinsModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
