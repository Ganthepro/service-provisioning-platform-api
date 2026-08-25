import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { OpenTelemetryModule } from '@metinseylan/nestjs-opentelemetry';
import { BatchSpanProcessor } from '@opentelemetry/sdk-trace-base';
import { OTLPTraceExporter } from '@opentelemetry/exporter-trace-otlp-http';
import { AsyncLocalStorageContextManager } from '@opentelemetry/context-async-hooks';
import { getNodeAutoInstrumentations } from '@opentelemetry/auto-instrumentations-node';
import {
  CompositePropagator,
  W3CTraceContextPropagator,
  W3CBaggagePropagator,
} from '@opentelemetry/core';
import { B3Propagator } from '@opentelemetry/propagator-b3';
import { PrometheusExporter } from '@opentelemetry/exporter-prometheus';
import { SpanStatusCode } from '@opentelemetry/api';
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

@Module({
  imports: [
    UsersModule,
    TemplatesModule,
    MicroservicesModule,
    JobModule,
    KubernetesModule,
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
    OpenTelemetryModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => ({
        serviceName: configService.get<string>(GLOBAL_CONFIG.SERVICE_NAME),
        metricReader: new PrometheusExporter({
          port: configService.get<number>(GLOBAL_CONFIG.PROMETHEUS_PORT),
        }),
        spanProcessor: new BatchSpanProcessor(
          new OTLPTraceExporter({
            url: configService.get<string>(GLOBAL_CONFIG.TELEMETRY_ENDPOINT),
          }),
        ),
        contextManager: new AsyncLocalStorageContextManager(),
        instrumentations: [
          getNodeAutoInstrumentations({
            '@opentelemetry/instrumentation-http': {
              responseHook: (span, response) => {
                if (response?.statusCode && response.statusCode >= 400) {
                  span.setStatus({
                    code: SpanStatusCode.ERROR,
                    message: `HTTP Status Code: ${response.statusCode}`,
                  });
                }
              },
            },
          }),
        ],
        textMapPropagator: new CompositePropagator({
          propagators: [
            new W3CTraceContextPropagator(),
            new W3CBaggagePropagator(),
            new B3Propagator(),
          ]
        })
      })
    }),
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule { }
